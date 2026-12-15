using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using AppointmentScheduler.Api.Data;
using AppointmentScheduler.Api.Models;
using AppointmentScheduler.Api.Services;
using AppointmentScheduler.Api.Stores;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using MongoDB.Bson;
using MongoDB.Driver;

namespace AppointmentScheduler.Api.Controllers;

/// <summary>
/// Admin account termination under /api/admin/accounts/{id}/deactivate.
/// Resolves notification recipients before changing account or booking records.
/// Provider-owned bookings use CancelBooked, without reopening the slot.
/// Client-owned bookings use ReleaseBooking, preserving canceled history
/// and creating a new Available slot.
/// Future open slots belonging to a terminated provider are soft-deleted.
/// Admin accounts cannot be deactivated here.
/// </summary>
[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/admin/accounts")]
public sealed class AccountDeactivationController(
    IUserStore users,
    IAppointmentStore appointments,
    IAppointmentAuditStore audit,
    INotificationService notifications,
    INotificationStore notificationStore,
    IServiceProvider services,
    IOptions<MongoDbSettings> options) : ControllerBase
{
    [HttpPost("{id}/deactivate")]
    public IActionResult Deactivate(string id)
    {
        var adminId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(adminId))
            return Unauthorized();

        var admin = users.GetById(adminId);

        if (admin is not { IsAdmin: true, IsActive: true })
            return Forbid();

        var user = users.GetById(id);

        if (user is null)
            return NotFound("Account not found.");

        if (user.IsAdmin)
            return BadRequest("Admin accounts cannot be deactivated here.");

        var now = DateTimeOffset.UtcNow;
        // Process future bookings in either role while leaving past appointments unchanged.
        var futureBookings = appointments.GetAll()
            .Where(item =>
                item.Status == AppointmentStatus.Booked &&
                item.StartDateTime > now)
            .Where(item =>
                item.UserId == id ||
                (
                    user.IsServiceProvider &&
                    ResolveProviderUserId(item.ProviderId) == id
                ))
            .ToList();

        // Resolve recipients before changing account or booking records.
        var recipients = new Dictionary<string, string>();

        foreach (var booking in futureBookings)
        {
            var isProviderBooking =
                user.IsServiceProvider &&
                ResolveProviderUserId(booking.ProviderId) == id;

            var recipient = isProviderBooking
                ? booking.UserId
                : ResolveProviderUserId(booking.ProviderId);

            if (recipient is null)
            {
                return Conflict(
                    "A booking's provider account could not be found. " +
                    "No changes were made.");
            }

            recipients[booking.Id] = recipient;
        }

        if (user.IsActive)
        {
            user.IsActive = false;

            user.IsTerminated = true;

            if (!users.Update(user))
                return Conflict("The account could not be updated. Please retry.");
            // Record the action in admin notifications, which persist when MongoDB is configured.
            foreach (var recipient in users.GetAll()
                .Where(account => account.IsAdmin && account.IsActive))
            {
                notificationStore.Add(new Notification
                {
                    UserId = recipient.Id,
                    Event = "account-deactivated",
                    EventLabel = "Account deactivated",
                    Message = $"{user.Username} deactivated by {admin.Username}.",
                    CreatedAt = now,
                    IsRead = false
                });
            }
        }

        var canceledCount = 0;
        var failedIds = new List<string>();

        foreach (var booking in futureBookings)
        {
            // Provider termination removes capacity; client termination reopens the provider's slot.
            var isProviderBooking =
                user.IsServiceProvider &&
                ResolveProviderUserId(booking.ProviderId) == id;

            var succeeded = isProviderBooking
                ? appointments.CancelBooked(booking.Id)
                : appointments.ReleaseBooking(booking.Id, user.Id);

            if (!succeeded)
            {
                failedIds.Add(booking.Id);
                continue;
            }

            audit.Add(new AppointmentAuditEntry
            {
                AppointmentId = booking.Id,
                ChangedByUserId = adminId,
                Timestamp = now,
                Action = AppointmentAuditEntry.Cancelled,
                OldStatus = AppointmentStatus.Booked,
                NewStatus = AppointmentStatus.Canceled
            });

            var cancellationReason =
                $"Appointment: {booking.StartDateTime:u}. " +
                (isProviderBooking
                    ? $"Provider {user.FirstName} {user.LastName}'s account was terminated."
                    : $"Client {user.FirstName} {user.LastName}'s account was terminated.");

            notifications.OnBookingCancelled(
                recipients[booking.Id],
                adminId,
                booking.Id,
                booking.Category,
                booking.Title,
                cancellationReason);

            canceledCount++;
        }

        if (user.IsServiceProvider)
        {
            // Withdraw future open slots so the terminated provider cannot receive new bookings.
            var openSlots = appointments.GetAll()
                .Where(item =>
                    item.Status == AppointmentStatus.Available &&
                    item.StartDateTime > now)
                .Where(item =>
                    ResolveProviderUserId(item.ProviderId) == user.Id)
                .ToList();

            foreach (var slot in openSlots)
            {
                if (!appointments.SoftDeleteSlot(slot.Id))
                {
                    failedIds.Add(slot.Id);
                    continue;
                }

                audit.Add(new AppointmentAuditEntry
                {
                    AppointmentId = slot.Id,
                    ChangedByUserId = adminId,
                    Timestamp = now,
                    Action = AppointmentAuditEntry.Cancelled,
                    OldStatus = AppointmentStatus.Available,
                    NewStatus = AppointmentStatus.Canceled
                });
            }
        }
        if (failedIds.Count > 0)
        {
            return Conflict(new
            {
                message =
                    "The account is deactivated, but some bookings changed " +
                    "while cancellation was processing. Refresh and retry.",
                canceledCount,
                failedAppointmentIds = failedIds
            });
        }

        return Ok(new
        {
            user.Id,
            user.IsActive,
            status = "Deactivated",
            canceledCount
        });
    }

    private string? ResolveProviderUserId(string providerId)
    {
        // Older appointments reference the provider's User ID directly.
        if (users.GetById(providerId) is { IsServiceProvider: true } direct)
            return direct.Id;

        var context = services.GetService<MongoDbContext>();

        if (context is not null)
        {
            var collection = context.Database
                .GetCollection<BsonDocument>(options.Value.ProvidersCollection);

            var filter = Builders<BsonDocument>.Filter.Eq("_id", providerId);

            if (ObjectId.TryParse(providerId, out var objectId))
                filter |= Builders<BsonDocument>.Filter.Eq("_id", objectId);

            var provider = collection.Find(filter).FirstOrDefault();

            if (provider is not null &&
                provider.TryGetValue("UserId", out var linkedId))
            {
                var linkedUser = users.GetById(linkedId.ToString()!);

                if (linkedUser is { IsServiceProvider: true })
                    return linkedUser.Id;
            }

            return null;
        }

        // In-memory providers use a stable ID derived from the User ID.
        return users.GetAll()
            .Where(candidate => candidate.IsServiceProvider)
            .FirstOrDefault(candidate =>
                Convert.ToHexString(
                    SHA256.HashData(
                        Encoding.UTF8.GetBytes("provider:" + candidate.Id)
                    )
                )[..24].ToLowerInvariant() == providerId)
            ?.Id;
    }
}

public sealed class DeactivateAccountRequest
{
    /// <summary>Optional free-text reason for the deactivation (max 500 characters).</summary>
    [Required]
    [StringLength(500)]
    public string Reason { get; set; } = string.Empty;
}
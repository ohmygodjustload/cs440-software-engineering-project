using AppointmentScheduler.Api.Auth;
using AppointmentScheduler.Api.Models;
using AppointmentScheduler.Api.Services;
using AppointmentScheduler.Api.Stores;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentScheduler.Api.Controllers;

/// <summary>
/// Manage appointments: list, retrieve, create, update and cancel (soft-delete).
/// </summary>
[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class AppointmentsController(
    IAppointmentStore store,
    IProviderStore? providerStore = null,
    ICurrentUser? currentUser = null,
    IUserStore? users = null,
    INotificationService? notificationService = null,
    IActivityStore? activity = null,
    IAppointmentAuditStore? audit = null) : ControllerBase
{
    /// <summary>
    /// List appointments with optional filtering and paging.
    /// </summary>
    /// <param name="from">Optional inclusive start of the half-open range.</param>
    /// <param name="to">Optional exclusive end of the half-open range.</param>
    /// <param name="category">Optional category filter.</param>
    /// <param name="status">Optional status filter.</param>
    /// <param name="providerId">Optional provider identifier filter.</param>
    /// <param name="page">Page number (1-based).</param>
    /// <param name="pageSize">Page size (max 100).</param>
    /// <returns>200 OK with a paged result of appointments, or 400 BadRequest for invalid ranges.</returns>
    [HttpGet]
    [ProducesResponseType<PagedResult<Appointment>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public ActionResult<PagedResult<Appointment>> List(
        [FromQuery] DateTimeOffset? from,
        [FromQuery] DateTimeOffset? to,
        [FromQuery] AppointmentCategory? category,
        [FromQuery] AppointmentStatus? status,
        [FromQuery] string? providerId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        if (from.HasValue && to.HasValue && to.Value < from.Value)
        {
            return BadRequest("to must not be before from.");
        }

        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = store.GetAll().AsQueryable();

        if (from.HasValue)
        {
            // Half-open [from, to): an appointment ending exactly at `from`
            // belongs to the previous range.
            query = query.Where(a => a.EndDateTime > from.Value);
        }

        if (to.HasValue)
        {
            // Half-open [from, to): an appointment starting exactly at `to`
            // belongs to the next range.
            query = query.Where(a => a.StartDateTime < to.Value);
        }

        if (category.HasValue)
        {
            query = query.Where(a => a.Category == category.Value);
        }

        if (status.HasValue)
        {
            query = query.Where(a => a.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(providerId))
        {
            query = query.Where(a => a.ProviderId == providerId);
        }

        // Slots and appointments from providers that are known but not yet approved by an
        // admin are never shown to clients (see BAAAM-138). Unknown provider ids (for
        // example legacy seed data with no Provider row) are left visible.
        query = query.Where(a => IsProviderVisible(a.ProviderId));

        var ordered = query.OrderBy(a => a.StartDateTime).ToList();
        var items = ordered.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        EnrichClientNames(items);

        return Ok(new PagedResult<Appointment>(items, ordered.Count, page, pageSize));
    }

    /// <summary>
    /// Get an appointment by identifier.
    /// </summary>
    /// <param name="id">Appointment identifier.</param>
    /// <returns>200 OK with the appointment or 404 NotFound when missing.</returns>
    [HttpGet("{id}")]
    [ProducesResponseType<Appointment>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public ActionResult<Appointment> GetById(string id)
    {
        var item = store.GetById(id);
        if (item is null) return NotFound();
        EnrichClientName(item);
        return Ok(item);
    }

    /// <summary>
    /// Create a new appointment.
    /// </summary>
    /// <param name="dto">Appointment create DTO with required StartDateTime and EndDateTime.</param>
    /// <returns>201 Created with the created appointment, or 400 BadRequest for invalid input.</returns>
    [HttpPost]
    [ProducesResponseType<Appointment>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public ActionResult<Appointment> Create([FromBody] CreateAppointmentDto dto)
    {
        if (!dto.StartDateTime.HasValue || !dto.EndDateTime.HasValue)
        {
            return BadRequest("StartDateTime and EndDateTime are required.");
        }

        if (dto.EndDateTime.Value <= dto.StartDateTime.Value)
        {
            return BadRequest("EndDateTime must be after StartDateTime.");
        }

        // Only approved providers may create appointments/slots (BAAAM-138). Unknown
        // provider ids pass through so demo flows without a Provider row keep working.
        var providerId = dto.ProviderId.Trim();
        var provider = providerStore?.GetById(providerId);
        if (provider is { IsApproved: false })
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                "This service provider has not been approved by an admin yet.");
        }

        var appointment = new Appointment
        {
            Title = dto.Title.Trim(),
            Category = dto.Category!.Value,
            StartDateTime = dto.StartDateTime.Value,
            EndDateTime = dto.EndDateTime.Value,
            ProviderId = providerId,
            ProviderName = string.IsNullOrWhiteSpace(dto.ProviderName)
                ? provider?.Name
                : dto.ProviderName.Trim(),
            UserId = string.IsNullOrWhiteSpace(dto.UserId) ? "demo-user" : dto.UserId.Trim(),
            Location = string.IsNullOrWhiteSpace(dto.Location) ? null : dto.Location.Trim(),
            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes,
            Status = AppointmentStatus.Booked
        };

        var created = store.Add(appointment);

        // A provider can be represented by a scheduler Provider id, while notifications
        // belong to the authenticated User account. Prefer the authenticated provider when
        // available so appointments created from scratch reach that account's history.
        var notifyingProviderId = currentUser?.UserId is { } currentProviderId
            && users?.GetById(currentProviderId) is { IsServiceProvider: true }
            ? currentProviderId
            : appointment.ProviderId;
        if (!string.IsNullOrWhiteSpace(notifyingProviderId))
        {
            notificationService?.OnAppointmentCreated(notifyingProviderId, created.Id, appointment.Category, appointment.Title);
        }

        // If there's a real client (not demo-user), notify both parties about the booking
        if (!string.IsNullOrWhiteSpace(appointment.UserId) && appointment.UserId != "demo-user")
        {
            notificationService?.OnAppointmentBooked(
                appointment.UserId,
                notifyingProviderId,
                created.Id,
                appointment.Category,
                appointment.Title,
                null);
        }

        audit?.Add(new AppointmentAuditEntry
        {
            AppointmentId = created.Id,
            ChangedByUserId = currentUser?.UserId ?? created.ProviderId,
            Action = AppointmentAuditEntry.Created,
            NewStatus = created.Status
        });
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    /// <summary>The signed-in client's Booked appointments, soonest first.</summary>
    [HttpGet("mine")]
    [ProducesResponseType<IReadOnlyList<Appointment>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public ActionResult<IReadOnlyList<Appointment>> GetMine()
    {
        if (currentUser?.UserId is not { } userId) return Unauthorized();
        if (users?.GetById(userId) is not { IsClient: true, IsActive: true }) return Forbid();
        var mineItems = store.GetAll()
            .Where(a => a.UserId == userId && a.Status != AppointmentStatus.Available)
            .OrderBy(a => a.StartDateTime).ThenBy(a => a.Id, StringComparer.Ordinal)
            .ToList();

        EnrichClientNames(mineItems);

        return Ok(mineItems);

    }
    /// <summary>
    /// List of the signed-in client's canceled appointments (by the client or by their provider),
    /// newest cancellation first.
    /// </summary>
    [HttpGet("mine/history")]
    [ProducesResponseType<IReadOnlyList<Appointment>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public ActionResult<IReadOnlyList<Appointment>> GetHistory()
    {
        if (currentUser?.UserId is not { } userId) return Unauthorized();
        if (users?.GetById(userId) is not { IsClient: true, IsActive: true }) return Forbid();

        var items = store.GetAll()
            .Where(a => a.UserId == userId && a.Status == AppointmentStatus.Canceled)
            .OrderByDescending(a => a.CanceledAt ?? DateTimeOffset.MinValue)
            .ThenByDescending(a => a.StartDateTime)
            .ToList();

        EnrichClientNames(items);

        return Ok(items);
    }

    /// <summary>Client updates only the notes on their own future Booked appointment.</summary>
    [HttpPatch("{id}/notes")]
    [ProducesResponseType<Appointment>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<Appointment> UpdateNotes(string id, [FromBody] UpdateNotesDto dto)
    {
        var (existing, error) = RequireOwnedFutureBooking(id);
        if (error is not null) return error;

        var notes = dto.Notes?.Trim() ?? "";
        if (!store.UpdateBookedNotes(id, currentUser!.UserId!, notes))
            return Conflict("The appointment was modified by another process. Please retry.");

        var updated = store.GetById(id)!;
        var ownerId = ResolveOwnerUserId(updated);
        if (!string.IsNullOrWhiteSpace(ownerId))
            notificationService?.OnBookingNotesUpdated(
                ownerId, currentUser.UserId!, updated.Id, updated.Category, updated.Title);
        return Ok(updated);
    }

    /// <summary>
    /// Client cancels their own future Booked appointment. The appointment stays visible in
    /// the client calendar as Canceled and appears in the client's canceled-appointment history.
    /// </summary>
    [HttpPost("{id}/cancel")]
    [ProducesResponseType<Appointment>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<Appointment> CancelBooking(string id)
    {
        var (existing, error) = RequireOwnedFutureBooking(id);
        if (error is not null) return error;

        var ownerId = ResolveOwnerUserId(existing!);
        if (!store.ReleaseBooking(id, currentUser!.UserId!))
            return Conflict("The appointment was modified by another process. Please retry.");

        var released = store.GetById(id)!;
        audit?.Add(new AppointmentAuditEntry
        {
            AppointmentId = released.Id,
            ChangedByUserId = currentUser.UserId!,
            Action = AppointmentAuditEntry.Cancelled,
            OldStatus = AppointmentStatus.Booked,
            NewStatus = AppointmentStatus.Canceled
        });
        if (!string.IsNullOrWhiteSpace(ownerId))
            notificationService?.OnBookingCancelled(
                ownerId, currentUser.UserId!, released.Id, released.Category, released.Title, "");
        return Ok(released);
    }

    /// <summary>Update an appointment (edit / reschedule / cancel via status). Admins only.</summary>
    /// <param name="id">Appointment identifier to update.</param>
    /// <param name="dto">Partial update payload. Fields left null are not modified.</param>
    /// <returns>200 OK with the updated appointment, 400 BadRequest for validation errors, or 404 NotFound when the appointment does not exist.</returns>
    [HttpPut("{id}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType<Appointment>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public ActionResult<Appointment> Update(string id, [FromBody] UpdateAppointmentDto dto)
    {
        var existing = store.GetById(id);
        if (existing is null)
        {
            return NotFound();
        }

        var originalTitle = existing.Title;
        var originalCategory = existing.Category;
        var originalStartDateTime = existing.StartDateTime;
        var originalEndDateTime = existing.EndDateTime;
        var originalProviderId = existing.ProviderId;
        var originalProviderName = existing.ProviderName;
        var originalLocation = existing.Location;
        var originalNotes = existing.Notes;
        var originalStatus = existing.Status;

        var startDateTime = dto.StartDateTime ?? existing.StartDateTime;
        var endDateTime = dto.EndDateTime ?? existing.EndDateTime;
        if (endDateTime <= startDateTime)
        {
            return BadRequest("EndDateTime must be after StartDateTime.");
        }

        if (dto.Title is not null)
        {
            if (string.IsNullOrWhiteSpace(dto.Title))
            {
                return BadRequest("Title cannot be empty.");
            }

            existing.Title = dto.Title.Trim();
        }

        if (dto.Category.HasValue)
        {
            existing.Category = dto.Category.Value;
        }

        existing.StartDateTime = startDateTime;
        existing.EndDateTime = endDateTime;

        if (dto.ProviderId is not null)
        {
            if (string.IsNullOrWhiteSpace(dto.ProviderId))
            {
                return BadRequest("ProviderId cannot be empty.");
            }

            var trimmedProviderId = dto.ProviderId.Trim();
            existing.ProviderId = trimmedProviderId;

            // Keep the denormalized ProviderName in sync when the provider changes,
            // unless the caller explicitly overrides it in the same request.
            if (dto.ProviderName is null)
            {
                existing.ProviderName = ResolveProviderName(trimmedProviderId);
            }
        }

        if (dto.ProviderName is not null)
        {
            existing.ProviderName = string.IsNullOrWhiteSpace(dto.ProviderName) ? null : dto.ProviderName.Trim();
        }

        if (dto.Location is not null)
        {
            existing.Location = string.IsNullOrWhiteSpace(dto.Location) ? null : dto.Location.Trim();
        }

        if (dto.Notes is not null)
        {
            existing.Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes;
        }

        var oldStatus = existing.Status;
        var notifyingProviderId = currentUser?.UserId is { } currentProviderId
            && users?.GetById(currentProviderId) is { IsServiceProvider: true }
            ? currentProviderId
            : existing.ProviderId;

        if (dto.Status.HasValue)
        {
            existing.Status = dto.Status.Value;
        }

        if (dto.Status.HasValue
            && oldStatus != AppointmentStatus.Canceled
            && existing.Status == AppointmentStatus.Canceled
            && !string.IsNullOrWhiteSpace(existing.UserId))
        {
            notificationService?.OnAppointmentCancelled(
                existing.UserId, notifyingProviderId, existing.Id, existing.Category, existing.Title, existing.Notes ?? string.Empty);
        }

        // NEW: Create notification when appointment status changes to Booked (first creation or booking)
        var statusChangedToBooked = dto.Status.HasValue && oldStatus != AppointmentStatus.Booked && dto.Status.Value == AppointmentStatus.Booked;
        if (statusChangedToBooked)
        {
            // Provider who owns the appointment - notification about appointment created
            if (!string.IsNullOrWhiteSpace(existing.ProviderId))
            {
                notificationService?.OnAppointmentCreated(
                    notifyingProviderId,
                    existing.Id,
                    existing.Category,
                    existing.Title);
            }
            // Client who booked - notification about appointment booked
            if (!string.IsNullOrWhiteSpace(existing.UserId))
            {
                notificationService?.OnAppointmentBooked(
                    existing.UserId,
                    notifyingProviderId,
                    existing.Id,
                    existing.Category,
                    existing.Title,
                    null);
            }
        }

        if (!store.Update(existing))
        {
            return Conflict("The appointment was modified by another process. Please retry.");
        }

        var changes = ActivityChangeFormatter.Describe(
            ("Title", originalTitle, existing.Title),
            ("Category", originalCategory, existing.Category),
            ("Start", originalStartDateTime, dto.StartDateTimeLocal ?? (object)existing.StartDateTime),
            ("End", originalEndDateTime, dto.EndDateTimeLocal ?? (object)existing.EndDateTime),
            ("Provider", originalProviderId, existing.ProviderId),
            ("Provider name", originalProviderName, existing.ProviderName),
            ("Location", originalLocation, existing.Location),
            ("Notes", originalNotes, existing.Notes),
            ("Status", originalStatus, existing.Status));
        var activityMessage = $"Appointment updated: {existing.Title}; {ActivityChangeFormatter.Summary(changes)}";
        notificationService?.OnAppointmentUpdated(existing.Id, existing.Category, existing.Title, currentUser?.UserId, changes);
        activity?.Add("APPOINTMENT_UPDATED", activityMessage, currentUser?.UserId, existing.Id);
        return Ok(existing);
    }

    /// <summary>Cancel an appointment by id. Admins only.</summary>
    /// <param name="id">Appointment identifier.</param>
    /// <remarks>
    /// Booked: status becomes Canceled, the client is removed, and the appointment is soft-deleted.
    /// Available: soft-deleted so it drops out of live lists.
    /// Other statuses return 409 Conflict.
    /// </remarks>
    /// <returns>204 No Content on success, 404 Not Found, or 409 Conflict.</returns>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public IActionResult Delete(string id)
    {
        var existing = store.GetById(id);
        if (existing is null)
        {
            return NotFound();
        }

        var adminId = currentUser?.UserId;
        if (existing.Status == AppointmentStatus.Booked)
        {
            var clientId = existing.UserId;
            if (!store.CancelBooked(id))
                return Conflict("The appointment was modified by another process. Please retry.");

            if (!string.IsNullOrWhiteSpace(adminId))
            {
                audit?.Add(new AppointmentAuditEntry
                {
                    AppointmentId = existing.Id,
                    ChangedByUserId = adminId,
                    Action = AppointmentAuditEntry.Cancelled,
                    OldStatus = AppointmentStatus.Booked,
                    NewStatus = AppointmentStatus.Canceled
                });
            }

            if (!string.IsNullOrWhiteSpace(clientId) && !string.IsNullOrWhiteSpace(adminId))
                notificationService?.OnBookingCancelled(
                    clientId, adminId, existing.Id, existing.Category, existing.Title, "");
            if (!string.IsNullOrWhiteSpace(existing.ProviderId) && !string.IsNullOrWhiteSpace(adminId))
                notificationService?.OnBookingCancelled(
                    existing.ProviderId, adminId, existing.Id, existing.Category, existing.Title, "");
            return NoContent();
        }

        if (existing.Status == AppointmentStatus.Available)
        {
            if (!store.SoftDeleteSlot(id))
                return Conflict("Slot is no longer available.");

            if (!string.IsNullOrWhiteSpace(adminId))
            {
                audit?.Add(new AppointmentAuditEntry
                {
                    AppointmentId = existing.Id,
                    ChangedByUserId = adminId,
                    Action = AppointmentAuditEntry.Cancelled,
                    OldStatus = AppointmentStatus.Available,
                    NewStatus = AppointmentStatus.Available
                });
            }

            if (!string.IsNullOrWhiteSpace(existing.ProviderId) && !string.IsNullOrWhiteSpace(adminId))
                notificationService?.OnBookingCancelled(
                    existing.ProviderId, adminId, existing.Id, existing.Category, existing.Title, "");
            return NoContent();
        }

        return Conflict("Only Booked or Available appointments can be cancelled.");
    }

    /// <summary>
    /// Look up the display name for a provider id. Returns null when no provider
    /// store is wired (tests) or the id is unknown, leaving ProviderName unset
    /// rather than failing the write.
    /// </summary>
    private string? ResolveProviderName(string providerId) =>
        providerStore?.GetById(providerId)?.Name;

    /// <summary>
    /// False only when the provider id maps to a known provider that is not approved.
    /// Unknown ids stay visible so legacy/demo data is not hidden by accident.
    /// </summary>
    private bool IsProviderVisible(string providerId) =>
        providerStore?.GetById(providerId) is not { IsApproved: false };

    private (Appointment? Appointment, ActionResult? Error) RequireOwnedFutureBooking(string id)
    {
        if (currentUser?.UserId is not { } userId) return (null, Unauthorized());
        if (users?.GetById(userId) is not { IsClient: true, IsActive: true }) return (null, Forbid());

        var existing = store.GetById(id);
        if (existing is null) return (null, NotFound());
        if (!string.Equals(existing.UserId, userId, StringComparison.Ordinal)) return (null, Forbid());
        if (existing.Status != AppointmentStatus.Booked || existing.StartDateTime <= DateTimeOffset.UtcNow)
            return (null, Conflict("Only Booked future appointments can be changed or canceled."));
        return (existing, null);
    }

    /// <summary>
    /// Prefer the authenticated User id that owns the provider account when the appointment's
    /// ProviderId is a Provider document id rather than a User id.
    /// </summary>
    private string ResolveOwnerUserId(Appointment appointment)
    {
        if (users?.GetById(appointment.ProviderId) is { IsServiceProvider: true })
            return appointment.ProviderId;
        return appointment.ProviderId;
    }

    /// <summary>
    /// Populates ClientName and ClientUsername on an appointment by looking up
    /// the client user account. No-op when the user store is not wired or the
    /// appointment has no client.
    /// </summary>
    private void EnrichClientName(Appointment appointment)
    {
        if (users is null || string.IsNullOrWhiteSpace(appointment.UserId)) return;
        var client = users.GetById(appointment.UserId);
        if (client is not null)
        {
            appointment.ClientName = $"{client.FirstName} {client.LastName}".Trim();
            appointment.ClientUsername = client.Username;
        }
    }

    private void EnrichClientNames(IEnumerable<Appointment> appointments)
    {
        if (users is null) return;
        foreach (var item in appointments)
        {
            EnrichClientName(item);
        }
    }
}


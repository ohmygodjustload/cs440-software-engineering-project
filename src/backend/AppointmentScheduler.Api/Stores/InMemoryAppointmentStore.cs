using System.Collections.Concurrent;
using AppointmentScheduler.Api.Models;

namespace AppointmentScheduler.Api.Stores;

/// <summary>
/// Thread-safe in-memory appointment store used when <c>MongoDb:ConnectionString</c> is unset.
/// <c>ReleaseBooking</c> (client cancel) marks the booking Canceled and inserts a fresh Available
/// slot at the same time; <c>CancelBooked</c> (provider/admin) cancels without recreating capacity.
/// </summary>
public sealed class InMemoryAppointmentStore : IAppointmentStore
{
    private readonly ConcurrentDictionary<string, Appointment> _items = new();
    private readonly Lock _slotGate = new();

    public IReadOnlyList<Appointment> GetAll() =>
        [.. _items.Values.Where(a => !a.IsDeleted).OrderBy(a => a.StartDateTime)];

    /// <summary>
    /// Returns all appointments, including soft-deleted ones, sorted by start time.
    /// Used by admin views that need to show historical/canceled appointments.
    /// </summary>
    public IReadOnlyList<Appointment> GetAllIncludingDeleted() =>
        [.. _items.Values.OrderBy(a => a.StartDateTime)];

    public Appointment? GetById(string id) =>
        _items.TryGetValue(id, out var a) && !a.IsDeleted ? a : null;

    public Appointment AddSlot(Appointment slot) => Add(slot);

    public Appointment Add(Appointment appointment)
    {
        if (string.IsNullOrWhiteSpace(appointment.Id))
        {
            appointment.Id = Guid.NewGuid().ToString("N");
        }

        _items[appointment.Id] = appointment;
        return appointment;
    }

    public bool UpdateSlot(Appointment slot)
    {
        if (!_items.TryGetValue(slot.Id, out var cur) || cur.IsDeleted ||
            cur.Status != AppointmentStatus.Available) return false;
        _items[slot.Id] = slot;
        return true;
    }

    public bool Update(Appointment appointment)
    {
        if (!_items.ContainsKey(appointment.Id))
        {
            return false;
        }

        _items[appointment.Id] = appointment;
        return true;
    }

    public bool SoftDeleteSlot(string id)
    {
        if (!_items.TryGetValue(id, out var cur) || cur.IsDeleted ||
            cur.Status != AppointmentStatus.Available) return false;
        var now = DateTimeOffset.UtcNow;
        cur.IsDeleted = true;
        cur.DeletedAt = now;
        cur.CanceledAt = now;
        cur.Status = AppointmentStatus.Canceled;
        return true;
    }

    public bool BookSlot(string id, string clientId, string notes)
    {
        lock (_slotGate)
        {
            if (!_items.TryGetValue(id, out var cur) || cur.IsDeleted ||
                cur.Status != AppointmentStatus.Available || cur.UserId is not null) return false;
            cur.UserId = clientId;
            cur.Status = AppointmentStatus.Booked;
            cur.Notes = notes;
            return true;
        }
    }

    public bool UpdateBookedNotes(string id, string clientId, string notes)
    {
        lock (_slotGate)
        {
            if (!TryGetBookedForClient(id, clientId, out var cur)) return false;
            cur!.Notes = notes;
            return true;
        }
    }

    public bool ReleaseBooking(string id, string clientId)
    {
        lock (_slotGate)
        {
            if (!TryGetBookedForClient(id, clientId, out var booking))
                return false;

            booking!.Status = AppointmentStatus.Canceled;
            booking.CanceledAt = DateTimeOffset.UtcNow;
            // Preserve the canceled booking and create separate availability without client notes.
            AddSlot(new Appointment
            {
                Title = booking.Title,
                Category = booking.Category,
                StartDateTime = booking.StartDateTime,
                EndDateTime = booking.EndDateTime,
                ProviderId = booking.ProviderId,
                ProviderName = booking.ProviderName,
                AppointmentTypeId = booking.AppointmentTypeId,
                Location = booking.Location,
                Status = AppointmentStatus.Available,
                UserId = null,
                Notes = null
            });

            return true;
        }
    }

    public bool RescheduleBooked(string id, string clientId, DateTimeOffset start, DateTimeOffset end)
    {
        lock (_slotGate)
        {
            if (!TryGetBookedForClient(id, clientId, out var cur)) return false;
            cur!.StartDateTime = start;
            cur.EndDateTime = end;
            return true;
        }
    }

    public bool CancelBooked(string id)
    {
        lock (_slotGate)
        {
            if (!_items.TryGetValue(id, out var cur) || cur.IsDeleted ||
                cur.Status != AppointmentStatus.Booked) return false;
            cur.Status = AppointmentStatus.Canceled;
            cur.CanceledAt = DateTimeOffset.UtcNow;
            return true;
        }
    }

    private bool TryGetBookedForClient(string id, string clientId, out Appointment? cur)
    {
        if (!_items.TryGetValue(id, out cur) || cur.IsDeleted ||
            cur.Status != AppointmentStatus.Booked ||
            !string.Equals(cur.UserId, clientId, StringComparison.Ordinal))
        {
            cur = null;
            return false;
        }
        return true;
    }

    public bool Remove(string id) => _items.TryRemove(id, out _);
}

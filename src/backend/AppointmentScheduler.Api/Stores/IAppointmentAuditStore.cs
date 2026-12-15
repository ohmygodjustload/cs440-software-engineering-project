using AppointmentScheduler.Api.Models;

namespace AppointmentScheduler.Api.Stores;

/// <summary>Storage abstraction for the immutable appointment audit ledger (CREATED, RESCHEDULED, STATUS_CHANGE, CANCELLED).</summary>
public interface IAppointmentAuditStore
{
    /// <summary>Appends a new audit entry.</summary>
    void Add(AppointmentAuditEntry entry);

    /// <summary>Newest first. Optional filters on UTC timestamp range and action name.</summary>
    IReadOnlyList<AppointmentAuditEntry> Query(
        DateTimeOffset? from = null,
        DateTimeOffset? to = null,
        string? action = null,
        int limit = 200);
}

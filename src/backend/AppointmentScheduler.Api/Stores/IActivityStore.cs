using AppointmentScheduler.Api.Models;

namespace AppointmentScheduler.Api.Stores;

/// <summary>
/// Ephemeral admin activity feed (action codes + messages), separate from
/// per-appointment <see cref="IAppointmentAuditStore"/> and from user notifications.
/// Writers include admin controllers and <see cref="Services.NotificationService"/> fan-out.
/// </summary>
public interface IActivityStore
{
    void Add(string action, string message, string? actorUserId = null, string? entityId = null);
    IReadOnlyList<ActivityEntry> GetAll(int limit = 200);
    void Clear();
}

using AppointmentScheduler.Api.Models;

namespace AppointmentScheduler.Api.Services;

/// <summary>
/// Turns appointment/slot lifecycle events into persisted account notifications.
/// User-facing appointment events honor per-category delivery toggles on the
/// target account; admin fan-out is handled by the implementation.
/// </summary>
public interface INotificationService
{
    /// <summary>The signed-in user (client or provider) created an appointment or slot.</summary>
    void OnAppointmentCreated(string userId, string appointmentId, AppointmentCategory category, string title);

    /// <summary>A service provider published a new available appointment slot.</summary>
    void OnSlotCreated(string providerId, string slotId, AppointmentCategory category, string title);

    /// <summary>A client booked an open provider slot.</summary>
    void OnAppointmentBooked(string clientId, string providerId, string appointmentId, AppointmentCategory category, string title, string? clientName = null);

    /// <summary>An appointment or slot was cancelled with a reason.</summary>
    void OnAppointmentCancelled(string clientId, string providerId, string appointmentId, AppointmentCategory category, string title, string reason);
    void OnAppointmentUpdated(string appointmentId, AppointmentCategory category, string title, string? actorUserId = null, string? changes = null);

    /// <summary>One party cancelled a booking; notify the other party (and admins).</summary>
    void OnBookingCancelled(string recipientId, string actorId, string appointmentId, AppointmentCategory category, string title, string reason);

    /// <summary>A provider rescheduled a booked appointment; notify the client (and admins).</summary>
    void OnBookingRescheduled(string clientId, string actorId, string appointmentId, AppointmentCategory category, string title, DateTimeOffset newStart);

    /// <summary>A client updated booking notes; notify the provider (and admins).</summary>
    void OnBookingNotesUpdated(string providerId, string clientId, string appointmentId, AppointmentCategory category, string title);
    void OnAccountCreated(User user);
    void OnAccountUpdated(User user, string? actorUserId = null, string? changes = null);
    void OnProviderRequestSubmitted(ProviderRequest request);
    void OnProviderRequestDecision(ProviderRequest request, bool approved);
    void OnNotificationSettingsUpdated(User user);

    int GetUnreadCount(string userId);
}

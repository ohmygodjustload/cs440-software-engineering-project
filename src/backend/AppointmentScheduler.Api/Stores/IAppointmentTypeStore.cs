using AppointmentScheduler.Api.Models;

namespace AppointmentScheduler.Api.Stores;

/// <summary>Storage abstraction for appointment types (service catalog entries).</summary>
public interface IAppointmentTypeStore
{
    /// <summary>Returns the appointment type with the given id, or null when not found.</summary>
    AppointmentType? GetById(string id);

    /// <summary>Returns all appointment types offered by a provider, newest first.</summary>
    IReadOnlyList<AppointmentType> GetByProviderId(string providerId);
}

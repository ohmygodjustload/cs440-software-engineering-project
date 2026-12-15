using AppointmentScheduler.Api.Models;

namespace AppointmentScheduler.Api.Stores;

/// <summary>Storage abstraction for provider locations.</summary>
public interface ILocationStore
{
    /// <summary>Returns the location with the given id, or null when not found.</summary>
    Location? GetById(string id);
}

namespace AppointmentScheduler.Api.Models;

/// <summary>
/// A published service type offered by a provider (for example "Dental Cleaning - 30 min").
/// An appointment's provider and location come from its <see cref="AppointmentType"/>.
/// </summary>
public sealed class AppointmentType {
    /// <summary>Unique identifier.</summary>
    public string Id { get; set; } = Guid.NewGuid().ToString("N");

    /// <summary>Identifier of the provider who offers this service type.</summary>
    public string ProviderId { get; set; } = string.Empty;

    /// <summary>Human-readable service name (for example "Deep Tissue Massage").</summary>
    public string CustomServiceName { get; set; } = string.Empty;

    /// <summary>Duration of the service in minutes.</summary>
    public int DurationInMinutes { get; set; }

    /// <summary>Price of the service.</summary>
    public decimal Price { get; set; }

    /// <summary>Identifier of the location where this service is offered.</summary>
    public string LocationId { get; set; } = string.Empty;

    /// <summary>Optional contact information for the service.</summary>
    public string? Contact { get; set; }

    /// <summary>Whether this service type is in the Medical category.</summary>
    public bool IsMedical { get; set; }

    /// <summary>Whether this service type is in the Beauty category.</summary>
    public bool IsBeauty { get; set; }

    /// <summary>Whether this service type is in the Fitness category.</summary>
    public bool IsFitness { get; set; }
}

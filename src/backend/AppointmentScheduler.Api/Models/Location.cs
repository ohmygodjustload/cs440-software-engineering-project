namespace AppointmentScheduler.Api.Models;

/// <summary>Physical location of a provider's practice.</summary>
public sealed class Location {
    /// <summary>Unique identifier.</summary>
    public string Id { get; set; } = Guid.NewGuid().ToString("N");

    /// <summary>Street address.</summary>
    public string Street { get; set; } = string.Empty;
    /// <summary>City.</summary>
    public string City { get; set; } = string.Empty;

    /// <summary>State or province.</summary>
    public string State { get; set; } = string.Empty;

    /// <summary>ZIP / postal code.</summary>
    public int Zip { get; set; }
    /// <summary>Formatted address for display.</summary>
    public override string ToString() => $"{Street}, {City}, {State}, {Zip}";
}

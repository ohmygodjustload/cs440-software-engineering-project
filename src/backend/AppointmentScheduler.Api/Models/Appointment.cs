using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace AppointmentScheduler.Api.Models;

/// <summary>
/// Stored appointment. This is also the response shape returned by the API
/// so the frontend has a single contract to code against.
/// Times are stored as <see cref="DateTimeOffset"/> and should be UTC.
/// </summary>
public sealed class Appointment {
    [BsonId]
    [BsonRepresentation(BsonType.String)]
    public string Id { get; set; } = Guid.NewGuid().ToString("N");

    /// <summary>Display title of the appointment or slot.</summary>
    public string Title { get; set; } = string.Empty;

    /// <summary>Service category: Medical, Beauty, or Fitness.</summary>
    public AppointmentCategory Category { get; set; }

    /// <summary>Start of the appointment/slot in UTC.</summary>
    public DateTimeOffset StartDateTime { get; set; }

    /// <summary>End of the appointment/slot in UTC.</summary>
    public DateTimeOffset EndDateTime { get; set; }

    /// <summary>Identifier of the provider who owns this appointment or slot.</summary>
    public string ProviderId { get; set; } = string.Empty;

    /// <summary>Denormalized provider display name (snapshot at write time).</summary>
    public string? ProviderName { get; set; }

    /// <summary>
    /// Id of the client who booked this appointment. Null for open slots
    /// (status == Available) and for appointments with no assigned client.
    /// </summary>
    public string? UserId { get; set; }

    /// <summary>Denormalized client full name (snapshot at write time).</summary>
    public string? ClientName { get; set; }

    /// <summary>Denormalized client username (snapshot at write time).</summary>
    public string? ClientUsername { get; set; }

    /// <summary>
    /// Optional reference to an <see cref="AppointmentType"/> when this appointment
    /// was created from a provider's published service type.
    /// </summary>
    public string? AppointmentTypeId { get; set; }

    /// <summary>Location of the appointment (may be null for slots).</summary>
    public string? Location { get; set; }

    /// <summary>Free-form notes on the appointment.</summary>
    public string? Notes { get; set; }

    /// <summary>Lifecycle status: Available (open slot), Booked, or Canceled.</summary>
    public AppointmentStatus Status { get; set; } = AppointmentStatus.Booked;

    /// <summary>Soft-delete flag. Queries filter these out; never returned to clients.</summary>
    [System.Text.Json.Serialization.JsonIgnore]
    public bool IsDeleted { get; set; }

    /// <summary>UTC timestamp when this appointment was soft-deleted.</summary>
    [System.Text.Json.Serialization.JsonIgnore]
    public DateTimeOffset? DeletedAt { get; set; }

    /// <summary>UTC timestamp when this appointment was canceled. Null when not canceled.</summary>
    public DateTimeOffset? CanceledAt { get; set; }
}

using System.ComponentModel.DataAnnotations;

namespace AppointmentScheduler.Api.Models;

/// <summary>Body for publishing a single provider slot (<c>POST /api/slot-publishing</c>).</summary>
public sealed class PublishSlotDto
{
    /// <summary>Display title of the slot.</summary>
    [Required, MaxLength(200)] public string Title { get; set; } = string.Empty;

    /// <summary>Service category: Medical, Beauty, or Fitness.</summary>
    [Required] public AppointmentCategory? Category { get; set; }

    /// <summary>Start of the slot in UTC.</summary>
    [Required] public DateTimeOffset? StartDateTime { get; set; }

    /// <summary>Location where the service is offered.</summary>
    [Required, MaxLength(300)] public string Location { get; set; } = string.Empty;

    /// <summary>Free-form notes on the slot (max 2000 characters).</summary>
    [MaxLength(2000)] public string? Notes { get; set; }
}

/// <summary>Body for publishing multiple slots at once.</summary>
public sealed class PublishSlotBatchDto
{
    /// <summary>Slots to publish (1-24 items).</summary>
    [Required, MinLength(1), MaxLength(24)]
    public List<PublishSlotDto> Slots { get; set; } = [];
}

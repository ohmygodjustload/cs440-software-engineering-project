using System.ComponentModel.DataAnnotations;

namespace AppointmentScheduler.Api.Models;

/// <summary>Body for creating a provider slot (<c>POST /api/slots</c>).</summary>
public sealed class CreateSlotDto
{
    /// <summary>Id of the <see cref="AppointmentType"/> this slot is based on.</summary>
    [Required] public string? AppointmentTypeId { get; set; }

    /// <summary>Start time of the slot in UTC.</summary>
    [Required] public DateTimeOffset? StartTime { get; set; }
}

/// <summary>Body for updating a provider slot.</summary>
public sealed class UpdateSlotDto
{
    /// <summary>Optional new appointment type for the slot.</summary>
    public string? AppointmentTypeId { get; set; }

    /// <summary>Optional new start time in UTC.</summary>
    public DateTimeOffset? StartTime { get; set; }

    /// <summary>Required when the slot is already Booked; the UI confirms after a 409 warning.</summary>
    public bool Confirm { get; set; }
}

/// <summary>Body for confirming a slot operation.</summary>
public sealed class ConfirmDto
{
    public bool Confirm { get; set; }
}

/// <summary>Returned when a slot is already booked and the client must confirm overwriting.</summary>
public sealed class BookedSlotConflict
{
    /// <summary>Human-readable conflict message.</summary>
    public string Message { get; set; } = string.Empty;

    /// <summary>Whether the client must explicitly confirm to proceed.</summary>
    public bool RequiresConfirm { get; set; } = true;

    /// <summary>Name of the client who currently holds the booking.</summary>
    public string? ClientName { get; set; }

    /// <summary>Start time of the conflicting booking.</summary>
    public DateTimeOffset StartDateTime { get; set; }
}

/// <summary>Body for booking a slot (<c>POST /api/slots/{id}/book</c>).</summary>
public sealed class BookSlotDto
{
    /// <summary>Optional notes for the booking (max 1000 characters).</summary>
    [MaxLength(1000)] public string? Notes { get; set; }
}

using System.ComponentModel.DataAnnotations;

namespace AppointmentScheduler.Api.Models;

/// <summary>Body for <c>PATCH /api/appointments/{id}/notes</c>.</summary>
public sealed class UpdateNotesDto
{
    /// <summary>New notes text (max 1000 characters).</summary>
    [MaxLength(1000)]
    public string? Notes { get; set; }
}

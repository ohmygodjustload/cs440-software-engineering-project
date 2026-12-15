using System.ComponentModel.DataAnnotations;

namespace AppointmentScheduler.Api.Models;

/// <summary>
/// Body for <c>PUT /api/users/{id}</c>. Only identity and category-notification fields are editable.
/// </summary>
public sealed class UserUpdateDto
{
    /// <summary>Client's first name (max 100 characters).</summary>
    [MaxLength(100)]
    public string? FirstName { get; set; }

    /// <summary>Client's last name (max 100 characters).</summary>
    [MaxLength(100)]
    public string? LastName { get; set; }

    /// <summary>Client's email address (max 320 characters).</summary>
    [MaxLength(320)]
    public string? Email { get; set; }

    /// <summary>Client's phone number (max 50 characters).</summary>
    [MaxLength(50)]
    public string? Phone { get; set; }

    /// <summary>Whether the client wants Medical category notifications.</summary>
    public bool NotifyMedical { get; set; } = true;

    /// <summary>Whether the client wants Beauty category notifications.</summary>
    public bool NotifyBeauty { get; set; } = true;

    /// <summary>Whether the client wants Fitness category notifications.</summary>
    public bool NotifyFitness { get; set; } = true;
}

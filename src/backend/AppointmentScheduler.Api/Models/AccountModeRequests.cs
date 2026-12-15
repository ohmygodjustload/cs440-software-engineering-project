using System.ComponentModel.DataAnnotations;
namespace AppointmentScheduler.Api.Models;

/// <summary>Request to add the provider role to an existing user account.</summary>
public sealed class AddProviderRoleRequest
{
    /// <summary>Service categories the provider offers (1-3 items).</summary>
    [Required, MinLength(1), MaxLength(3)]
    public List<AppointmentCategory> ServiceTypes { get; set; } = [];
    public ServiceCredentialRequest? MedicalCredentials { get; set; }
    public ServiceCredentialRequest? BeautyCredentials { get; set; }
    public ServiceCredentialRequest? FitnessCredentials { get; set; }
}

/// <summary>Combined view of a user account and their provider application status.</summary>
public sealed record AccountModeStatus(User User, ProviderApplicationStatus? Application);

/// <summary>Read-only summary of a provider application.</summary>
public sealed record ProviderApplicationStatus(string Id, string Status, string Notes, DateTimeOffset SubmittedAt);

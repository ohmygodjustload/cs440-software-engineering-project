namespace AppointmentScheduler.Api.Models;

/// <summary>Response returned after registration: optional token/expiry, the created user, and whether approval is required.</summary>
public sealed class RegisterResponse
{
    /// <summary>JWT bearer token (null when the account requires approval before signing in).</summary>
    public string? Token { get; init; }

    /// <summary>UTC token expiry (null when the account requires approval before signing in).</summary>
    public DateTimeOffset? ExpiresAt { get; init; }

    /// <summary>Public user profile that was created.</summary>
    public required User User { get; init; }

    /// <summary>True when the account must be approved by an admin before it can sign in.</summary>
    public bool RequiresApproval { get; init; }
}

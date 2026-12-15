namespace AppointmentScheduler.Api.Models;

/// <summary>Successful authentication response: JWT token, expiry, and public user payload.</summary>
public sealed class AuthResponse
{
    /// <summary>JWT bearer token.</summary>
    public required string Token { get; init; }

    /// <summary>UTC instant at which the token expires.</summary>
    public required DateTimeOffset ExpiresAt { get; init; }

    /// <summary>Public user profile (password never included).</summary>
    public required User User { get; init; }
}

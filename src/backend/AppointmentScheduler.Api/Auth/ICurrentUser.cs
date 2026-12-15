namespace AppointmentScheduler.Api.Auth;

/// <summary>Resolves the signed-in user id for controllers (JWT claim first).</summary>
public interface ICurrentUser {
    string? UserId { get; }
}

/// <summary>
/// Production path uses the JWT <c>NameIdentifier</c> claim. In Development only,
/// falls back to <c>X-User-Id</c> or <c>DevUser:UserId</c> so local tooling can call
/// protected endpoints without minting a token.
/// </summary>
public sealed class DevCurrentUser(IHttpContextAccessor http, IConfiguration config, IHostEnvironment env)
    : ICurrentUser {
    public string? UserId {
        get {
            var ctx = http.HttpContext;
            var claim = ctx?.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

            if (!string.IsNullOrWhiteSpace(claim)) return claim;

            if (!env.IsDevelopment()) return null;

            var header = ctx?.Request.Headers["X-User-Id"].FirstOrDefault();

            return !string.IsNullOrEmpty(header) ? header : config["DevUser:UserId"];
        }
    }
}

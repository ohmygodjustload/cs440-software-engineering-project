namespace AppointmentScheduler.Api.Stores;

/// <summary>
/// Stable ids shared by in-memory seed data (demo users, location, appointment type).
/// Used only when Mongo is not configured; live Atlas data does not depend on these constants.
/// </summary>
public sealed class SeedIds {
    public const string ProviderUser = "6abc1939a313dfdf8ecc0265";
    public const string ClientUser   = "6abc20bda313dfdf8ecc0286";
    public const string AdminUser    = "6abc2000a313dfdf8ecc0001";
    public const string Location     = "6abc2000a313dfdf8ecc0003";
    public const string Type         = "6abc2000a313dfdf8ecc0004";
}

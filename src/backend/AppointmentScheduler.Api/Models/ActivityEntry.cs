using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace AppointmentScheduler.Api.Models;

/// <summary>
/// One row in the admin activity feed. <c>Action</c> is a stable code
/// (e.g. ACCOUNT_UPDATED); <c>Message</c> is human-readable. Distinct from
/// appointment audit-log entries and from per-user notifications.
/// </summary>
public sealed class ActivityEntry
{
    [BsonId]
    [BsonRepresentation(BsonType.String)]
    public string Id { get; set; } = Guid.NewGuid().ToString("N");

    public DateTimeOffset Timestamp { get; set; } = DateTimeOffset.UtcNow;
    public string Action { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; } = true;
    public string? ActorUserId { get; set; }
    public string? EntityId { get; set; }
}

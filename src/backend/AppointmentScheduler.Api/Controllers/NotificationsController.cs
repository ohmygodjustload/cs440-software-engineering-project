using AppointmentScheduler.Api.Auth;
using AppointmentScheduler.Api.Models;
using AppointmentScheduler.Api.Services;
using AppointmentScheduler.Api.Stores;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

namespace AppointmentScheduler.Api.Controllers;

/// <summary>
/// Account notifications for signed-in accounts. Admins can also review the complete
/// notification stream received by every account.
/// </summary>
[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class NotificationsController(
    ICurrentUser currentUser,
    IUserStore users,
    INotificationStore notifications) : ControllerBase
{
    /// <summary>
    /// Returns the signed-in account's notifications. Admins may also read every account's
    /// notifications by omitting <c>mine=true</c>; non-admins must pass <c>mine=true</c>.
    /// </summary>
    /// <param name="mine">When true, scopes results to the signed-in account.</param>
    /// <returns>200 OK with the notification list, or 400/401/403 for missing authz.</returns>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<Notification>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public ActionResult<IReadOnlyList<Notification>> List([FromQuery] bool mine = false)
    {
        if (!mine) return BadRequest("Query parameter 'mine=true' is required.");
        if (currentUser.UserId is null) return Unauthorized();

        var user = users.GetById(currentUser.UserId);
        if (user is null) return Forbid();

        return Ok(user.IsAdmin ? notifications.GetAll() : notifications.GetAll(currentUser.UserId));
    }

    /// <summary>Marks all of the signed-in account's unread notifications as read.</summary>
    /// <returns>200 OK with a <see cref="MarkAllReadResult"/> reporting how many were updated.</returns>
    [HttpPost("mark-all-read")]
    [ProducesResponseType<MarkAllReadResult>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public ActionResult<MarkAllReadResult> MarkAllRead()
    {
        if (currentUser.UserId is null) return Unauthorized();

        var user = users.GetById(currentUser.UserId);
        if (user is null) return Forbid();

        var updated = notifications.MarkAllRead(currentUser.UserId);
        return Ok(new MarkAllReadResult { Updated = updated });
    }
}

public sealed class MarkAllReadResult
{
    /// <summary>Number of notifications marked as read.</summary>
    public bool Updated { get; set; }
}

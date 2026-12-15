using System.Security.Claims;
using AppointmentScheduler.Api.Models;
using AppointmentScheduler.Api.Security;
using AppointmentScheduler.Api.Stores;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
namespace AppointmentScheduler.Api.Controllers;

/// <summary>
/// Self-service dual-role upgrades on the signed-in account (<c>/api/account/modes</c>).
/// Enabling client or refreshing after an admin approval reissues a JWT from the authoritative
/// user record — role flags never come from the browser. Errors surface as
/// <see cref="AccountModeException"/> status codes (400/403/409).
/// </summary>
[ApiController]
[Authorize]
[Route("api/account/modes")]
public sealed class AccountModesController(AccountModeWorkflow workflow, JwtTokenService tokens) : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => Run(id => Ok(workflow.Status(id)));

    [HttpPost("enable-client")]
    public IActionResult EnableClient() => Run(id => Ok(tokens.CreateToken(workflow.EnableClient(id))));

    [HttpPost("provider-application")]
    public IActionResult Apply([FromBody] AddProviderRoleRequest dto) => Run(id =>
        StatusCode(201, workflow.Apply(id, dto)));

    // Reissue from the authoritative account after an admin approved the application. No role flags come from the browser.
    [HttpPost("refresh-session")]
    public IActionResult RefreshSession() => Run(id => Ok(tokens.CreateToken(workflow.Status(id).User)));

    private IActionResult Run(Func<string, IActionResult> action)
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(id)) return Unauthorized();
        try { return action(id); }
        catch (AccountModeException error) { return StatusCode(error.Status, error.Message); }
    }
}

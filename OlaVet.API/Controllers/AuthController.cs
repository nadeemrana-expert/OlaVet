// =============================================
// File: OlaVet.API/Controllers/AuthController.cs
// Registration, login, token refresh, logout and account endpoints.
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OlaVet.API.Configuration;
using OlaVet.API.Extensions;
using OlaVet.Application.DTOs.Auth;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;

namespace OlaVet.API.Controllers;

/// <summary>
/// The access token is returned in the JSON body; the client keeps it in memory and sends it as
/// <c>Authorization: Bearer</c>. The refresh token is never in a body: it lives in an HttpOnly cookie that
/// only the browser can send, and only to <c>/api/auth</c>.
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class AuthController(IAuthService authService) : ControllerBase
{
    public const string RefreshCookieName = "olavet_refresh";
    private const string RefreshCookiePath = "/api/auth";

    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [ProducesResponseType<AuthResponseDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Register(RegisterDto dto)
    {
        var result = await authService.RegisterAsync(dto, ClientIp);
        if (!result.IsSuccess)
        {
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Registration failed", detail: result.Error);
        }

        return SignedIn(result.Data!);
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [ProducesResponseType<AuthResponseDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        var result = await authService.LoginAsync(dto, ClientIp);
        if (!result.IsSuccess)
        {
            return Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Sign-in failed", detail: result.Error);
        }

        return SignedIn(result.Data!);
    }

    /// <summary>
    /// Exchanges the refresh-token cookie for a new access token, and rotates the cookie. Also used on page load
    /// to restore a session, so it is anonymous: the cookie is the credential.
    /// </summary>
    [HttpPost("refresh-token")]
    [AllowAnonymous]
    [ProducesResponseType<AuthResponseDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> RefreshToken()
    {
        var result = await authService.RefreshAsync(Request.Cookies[RefreshCookieName] ?? string.Empty, ClientIp);
        if (!result.IsSuccess)
        {
            ClearRefreshCookie();
            return Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Not signed in", detail: result.Error);
        }

        return SignedIn(result.Data!);
    }

    /// <summary>
    /// Ends this browser's session. Anonymous on purpose: a user whose access token has already expired must
    /// still be able to sign out and have their refresh token revoked.
    /// </summary>
    [HttpPost("logout")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout()
    {
        await authService.RevokeAsync(Request.Cookies[RefreshCookieName], ClientIp);
        ClearRefreshCookie();
        return NoContent();
    }

    /// <summary>Changes the password and signs out every session, including this one.</summary>
    [HttpPost("change-password")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ChangePassword(ChangePasswordDto dto)
    {
        var result = await authService.ChangePasswordAsync(User.GetUserId(), dto);
        if (!result.IsSuccess)
        {
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Password not changed", detail: result.Error);
        }

        ClearRefreshCookie();
        return NoContent();
    }

    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType<AuthResponseDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetCurrentUser()
    {
        var result = await authService.GetCurrentUserAsync(User.GetUserId());
        return result.IsSuccess
            ? Ok(result.Data)
            : Problem(statusCode: StatusCodes.Status404NotFound, title: "Not found", detail: result.Error);
    }

    /// <summary>Admin only: creates a Vet, LabTechnician or StoreManager account linked to an existing profile.</summary>
    [HttpPost("create-staff-account")]
    [Authorize(Roles = RoleNames.Admin)]
    [ProducesResponseType<AuthResponseDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateStaffAccount(CreateStaffAccountDto dto)
    {
        var result = await authService.CreateStaffAccountAsync(dto);
        return result.IsSuccess
            ? Ok(result.Data)
            : Problem(statusCode: StatusCodes.Status400BadRequest, title: "Account not created", detail: result.Error);
    }

    // ------------------------------------------------------------------ helpers

    // The real client IP: UseForwardedHeaders has already applied a trusted X-Forwarded-For. Reading the header
    // directly would let any client write whatever IP it likes into the audit trail.
    private string? ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString();

    private OkObjectResult SignedIn(AuthSession session)
    {
        Response.Cookies.Append(RefreshCookieName, session.RefreshToken, RefreshCookieOptions(session.RefreshTokenExpiresAt));
        return Ok(session.Response);
    }

    private void ClearRefreshCookie() =>
        // Deleting a cookie only works with the same path/flags it was set with.
        Response.Cookies.Delete(RefreshCookieName, RefreshCookieOptions(expires: null));

    /// <summary>
    /// HttpOnly: invisible to JavaScript. Secure: HTTPS only (whenever the original request was HTTPS).
    /// SameSite=Strict: never sent on requests started by other sites, which blocks CSRF. This works because
    /// the frontend calls the API on its own origin through a proxy (see docs/auth.md), so the cookie is
    /// first-party. Path: only sent to the auth endpoints, not with every API call.
    /// </summary>
    private CookieOptions RefreshCookieOptions(DateTime? expires) => new()
    {
        HttpOnly = true,
        Secure = Request.IsHttps,
        SameSite = SameSiteMode.Strict,
        Path = RefreshCookiePath,
        Expires = expires,
        IsEssential = true,
    };
}

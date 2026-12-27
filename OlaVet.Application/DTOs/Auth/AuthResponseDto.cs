// =============================================
// File: OlaVet.Application/DTOs/Auth/AuthResponseDto.cs
// DTO for authentication response
// =============================================

namespace OlaVet.Application.DTOs.Auth;

/// <summary>
/// What the client receives after login, registration or a refresh. The refresh token is deliberately not
/// here: it travels only in an HttpOnly cookie, so page scripts (and any XSS) can never read it.
/// </summary>
public class AuthResponseDto
{
    public int UserId { get; set; }
    public string Email { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string AccessToken { get; set; } = string.Empty;
    public DateTime AccessTokenExpiry { get; set; }
    public IEnumerable<string> Roles { get; set; } = [];
    public IEnumerable<string> Permissions { get; set; } = [];

    // The caller's own profile, by role (null when not linked). The same ids are in the access token; they
    // are here so the app can fill in "my pets", "my hours" and so on without asking for them.
    public int? PetOwnerId { get; set; }
    public int? VetId { get; set; }
    public int? LabId { get; set; }
    public int? StoreId { get; set; }
}

/// <summary>
/// The result of signing in: the response body plus the refresh token, which the API layer puts in a cookie.
/// </summary>
public sealed record AuthSession(AuthResponseDto Response, string RefreshToken, DateTime RefreshTokenExpiresAt);

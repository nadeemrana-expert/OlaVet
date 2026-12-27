// =============================================
// File: OlaVet.Application/Security/JwtSettings.cs
// JWT configuration settings model
// =============================================

namespace OlaVet.Application.Security;

/// <summary>
/// JWT and refresh-token settings, bound from the "JwtSettings" configuration section.
/// </summary>
public class JwtSettings
{
    public const string SectionName = "JwtSettings";

    /// <summary>HMAC-SHA256 signing key: at least 32 characters. A secret; never in appsettings.json.</summary>
    public string SecretKey { get; set; } = string.Empty;

    /// <summary>Token issuer (this API).</summary>
    public string Issuer { get; set; } = string.Empty;

    /// <summary>Token audience (the client app).</summary>
    public string Audience { get; set; } = string.Empty;

    /// <summary>
    /// Access tokens are short-lived: a leaked one is useful for minutes, not days. The client refreshes
    /// silently with the refresh-token cookie when it expires.
    /// </summary>
    public int AccessTokenExpiryMinutes { get; set; } = 15;

    /// <summary>
    /// How long a session survives without activity. Every refresh issues a new token with a fresh expiry,
    /// so active users stay signed in.
    /// </summary>
    public int RefreshTokenExpiryDays { get; set; } = 7;

    /// <summary>
    /// A rotated refresh token presented again within this window is treated as a benign race (two tabs
    /// refreshing at once) rather than theft: the request fails, but other sessions aren't revoked.
    /// </summary>
    public int RefreshTokenReuseGraceSeconds { get; set; } = 30;
}

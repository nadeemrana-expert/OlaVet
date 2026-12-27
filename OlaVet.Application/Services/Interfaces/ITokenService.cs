// =============================================
// File: OlaVet.Application/Services/Interfaces/ITokenService.cs
// Token generation service interface
// =============================================

using OlaVet.Domain.Entities;

namespace OlaVet.Application.Services.Interfaces;

public sealed record AccessToken(string Token, DateTime ExpiresAt);

public interface ITokenService
{
    /// <summary>A signed, short-lived JWT carrying the user's id, roles, permissions and profile ids.</summary>
    AccessToken GenerateAccessToken(ApplicationUser user, IEnumerable<string> roles, IEnumerable<string> permissions);

    /// <summary>A new opaque refresh token: 256 random bits, URL-safe base64.</summary>
    string GenerateRefreshToken();

    /// <summary>The value stored in the database for a refresh token (SHA-256, hex).</summary>
    string HashRefreshToken(string refreshToken);
}

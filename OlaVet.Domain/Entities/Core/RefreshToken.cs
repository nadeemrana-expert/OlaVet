// =============================================
// File: OlaVet.Domain/Entities/Core/RefreshToken.cs
// Refresh token entity for token rotation
// =============================================

namespace OlaVet.Domain.Entities;

/// <summary>
/// A refresh token issued to one browser session. Each token can be used once: using it revokes it and issues
/// a replacement (rotation). Presenting an already-rotated token again is treated as theft (reuse detection).
/// <para>
/// Only a SHA-256 hash of the token is stored, the same idea as storing password hashes: someone who can read
/// the database still can't use the tokens in it.
/// </para>
/// </summary>
public class RefreshToken
{
    public int RefreshTokenId { get; set; }

    /// <summary>SHA-256 of the token, hex encoded. The token itself only ever exists in the user's cookie.</summary>
    public string TokenHash { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public string? CreatedByIp { get; set; }
    public DateTime? RevokedAt { get; set; }
    public string? RevokedByIp { get; set; }

    /// <summary>Hash of the token that replaced this one when it was rotated.</summary>
    public string? ReplacedByTokenHash { get; set; }

    public string? RevokeReason { get; set; }

    public int UserId { get; set; }
    public virtual ApplicationUser User { get; set; } = null!;

    public bool IsExpired => DateTime.UtcNow >= ExpiresAt;
    public bool IsRevoked => RevokedAt != null;
    public bool IsActive => !IsRevoked && !IsExpired;
}

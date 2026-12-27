// =============================================
// File: OlaVet.Domain/Interfaces/IUserRepository.cs
// Repository interface for user operations
// =============================================

using OlaVet.Domain.Entities;

namespace OlaVet.Domain.Interfaces;

/// <summary>
/// Repository for user-related database operations
/// </summary>
public interface IUserRepository
{
    Task<ApplicationUser?> GetByIdAsync(int id);
    Task<ApplicationUser?> GetByEmailAsync(string email);
    Task<ApplicationUser?> GetByIdWithRolesAsync(int userId);
    Task<bool> EmailExistsAsync(string email);
    /// <summary>The user owning the refresh token with this hash, with roles, permissions and all refresh tokens.</summary>
    Task<ApplicationUser?> GetByRefreshTokenHashAsync(string tokenHash);

    /// <summary>The user with roles, permissions and refresh tokens (for operations that revoke sessions).</summary>
    Task<ApplicationUser?> GetByIdWithRefreshTokensAsync(int userId);

    /// <summary>Whether a user account is already linked to this vet profile.</summary>
    Task<bool> IsVetLinkedAsync(int vetId);
    Task<ApplicationUser> AddAsync(ApplicationUser user);
    void Update(ApplicationUser user);
}

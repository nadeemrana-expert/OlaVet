// =============================================
// File: OlaVet.Application/Services/Interfaces/IAuthService.cs
// Authentication service interface
// =============================================

using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Auth;

namespace OlaVet.Application.Services.Interfaces;

public interface IAuthService
{
    /// <summary>Self-registration. Always creates a PetOwner; staff accounts are created by an admin.</summary>
    Task<Result<AuthSession>> RegisterAsync(RegisterDto dto, string? ipAddress = null);

    Task<Result<AuthSession>> LoginAsync(LoginDto dto, string? ipAddress = null);

    /// <summary>Exchanges a refresh token for a new access token and a new (rotated) refresh token.</summary>
    Task<Result<AuthSession>> RefreshAsync(string refreshToken, string? ipAddress = null);

    /// <summary>Logout: revokes the session's refresh token. Succeeds even if the token is unknown or expired.</summary>
    Task RevokeAsync(string? refreshToken, string? ipAddress = null);

    Task<Result<bool>> ChangePasswordAsync(int userId, ChangePasswordDto dto);

    Task<Result<AuthResponseDto>> GetCurrentUserAsync(int userId);

    /// <summary>Admin only: creates a Vet, LabTechnician or StoreManager account linked to its profile.</summary>
    Task<Result<AuthResponseDto>> CreateStaffAccountAsync(CreateStaffAccountDto dto);
}

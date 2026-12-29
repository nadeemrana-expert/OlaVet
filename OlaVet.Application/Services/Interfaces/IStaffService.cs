using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Auth;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>Staff accounts, for admins. Creating one is <see cref="IAuthService.CreateStaffAccountAsync"/>.</summary>
public interface IStaffService
{
    Task<Result<IReadOnlyList<StaffAccountDto>>> GetAllAsync(CancellationToken ct = default);

    /// <summary>
    /// Deactivating stops the account signing in and ends its sessions; an access token already issued still works
    /// until it expires (minutes). Nothing the person did is removed, and the account can be reactivated.
    /// </summary>
    Task<Result<StaffAccountDto>> SetActiveAsync(int userId, bool isActive, CancellationToken ct = default);
}

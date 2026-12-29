using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Auth;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class StaffService(
    IUnitOfWork unitOfWork, ICurrentUser currentUser, IOptions<ClinicSettings> clinic, TimeProvider clock, ILogger<StaffService> logger)
    : IStaffService
{
    public async Task<Result<IReadOnlyList<StaffAccountDto>>> GetAllAsync(CancellationToken ct = default)
    {
        var upcoming = await UpcomingAsync(ct);
        return Result<IReadOnlyList<StaffAccountDto>>.Success((await unitOfWork.Users.GetStaffAsync(ct)).Select(u => ToDto(u, upcoming)).ToList());
    }


    public async Task<Result<StaffAccountDto>> SetActiveAsync(int userId, bool isActive, CancellationToken ct = default)
    {
        var user = await unitOfWork.Users.GetStaffByIdAsync(userId, ct);
        if (user is null)
        {
            return Result<StaffAccountDto>.NotFound($"Staff account with ID {userId} not found");
        }

        if (user.IsActive != isActive)
        {
            user.IsActive = isActive;
            if (!isActive)
            {
                foreach (var token in user.RefreshTokens.Where(t => t.IsActive))
                {
                    token.RevokedAt = clock.GetUtcNow().UtcDateTime;
                    token.RevokeReason = "Account deactivated";
                }
            }

            await unitOfWork.SaveChangesAsync(ct);
            logger.LogInformation("Staff account {UserId} {Change} by user {AdminId}", userId, isActive ? "reactivated" : "deactivated", currentUser.UserId);
        }

        return ToDto(user, await UpcomingAsync(ct));
    }

    /// <summary>Counted like the upcoming list it links to: from the start of today.</summary>
    private Task<IReadOnlyDictionary<int, int>> UpcomingAsync(CancellationToken ct) =>
        unitOfWork.VetAppointments.CountUpcomingByVetAsync(ClinicTime.StartOfTodayUtc(clock, clinic.Value.TimeZoneInfo), ct);

    private static StaffAccountDto ToDto(ApplicationUser user, IReadOnlyDictionary<int, int> upcoming) => new()
    {
        UserId = user.UserId,
        Email = user.Email,
        FirstName = user.FirstName,
        LastName = user.LastName,
        Role = user.UserRoles.Select(r => r.Role.Name).FirstOrDefault() ?? string.Empty,
        EntityId = user.VetId ?? user.LabId ?? user.StoreId ?? 0,
        EntityName = user.Vet?.VetName ?? user.Lab?.LabName ?? user.Store?.StoreName ?? string.Empty,
        IsActive = user.IsActive,
        LastLoginDate = user.LastLoginDate,
        UpcomingVisits = user.VetId is { } vetId ? upcoming.GetValueOrDefault(vetId) : 0,
    };
}

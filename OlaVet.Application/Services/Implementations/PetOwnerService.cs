// =============================================
// File: OlaVet.Application/Services/Implementations/PetOwnerService.cs
// =============================================

using Microsoft.Extensions.Logging;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Payment;
using OlaVet.Application.DTOs.PetOwner;
using OlaVet.Application.Mappings;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class PetOwnerService(IUnitOfWork unitOfWork, ICurrentUser currentUser, TimeProvider clock, ILogger<PetOwnerService> logger)
    : IPetOwnerService
{
    public async Task<Result<PagedResult<PetOwnerDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default)
    {
        var paged = await unitOfWork.PetOwners.GetPagedAsync(page, pageSize,
            predicate: o => o.IsActive, orderBy: o => o.OwnerName, cancellationToken: ct);

        return new PagedResult<PetOwnerDto>(paged.Items.Select(ForDirectory).ToList(), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<PetOwnerDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var owner = await unitOfWork.PetOwners.GetByIdAsync(id, ct);
        return CheckAccess(owner, id) ?? Result<PetOwnerDto>.Success(owner!.ToDto());
    }

    public async Task<Result<PetOwnerWithPetsDto>> GetWithPetsAsync(int id, CancellationToken ct = default)
    {
        var owner = await unitOfWork.PetOwners.GetWithPetsAsync(id);
        return CheckAccess(owner, id)?.As<PetOwnerWithPetsDto>() ?? Result<PetOwnerWithPetsDto>.Success(owner!.ToWithPetsDto());
    }

    public async Task<Result<IReadOnlyList<PetOwnerDto>>> SearchAsync(string term, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(term))
        {
            return Result<IReadOnlyList<PetOwnerDto>>.Failure("Search term is required", ErrorType.Validation);
        }

        var owners = await unitOfWork.PetOwners.SearchAsync(term.Trim());
        return Result<IReadOnlyList<PetOwnerDto>>.Success(owners.Select(ForDirectory).ToList());
    }

    public async Task<Result<PetOwnerDto>> CreateAsync(CreatePetOwnerDto dto, CancellationToken ct = default)
    {
        if (await unitOfWork.PetOwners.AnyAsync(o => o.Email == dto.Email.Trim(), ct))
        {
            return Result<PetOwnerDto>.Conflict("A pet owner with this email already exists.");
        }

        var owner = new PetOwner { RegistrationDate = DateTime.UtcNow };
        owner.Apply(new UpdatePetOwnerDto
        {
            OwnerName = dto.OwnerName, Email = dto.Email, ContactNumber = dto.ContactNumber,
            HomeAddress = dto.HomeAddress, DateOfBirth = dto.DateOfBirth, Gender = dto.Gender,
        });

        if (dto.InitialWalletBalance > 0)
        {
            owner.TopUp(dto.InitialWalletBalance, "Opening balance", clock.GetUtcNow().UtcDateTime);
        }

        await unitOfWork.PetOwners.AddAsync(owner, ct);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Pet owner {OwnerId} created", owner.PetOwnerId);
        return owner.ToDto();
    }

    public async Task<Result<PetOwnerDto>> UpdateAsync(int id, UpdatePetOwnerDto dto, CancellationToken ct = default)
    {
        var owner = await unitOfWork.PetOwners.GetByIdAsync(id, ct);
        if (CheckAccess(owner, id) is { } denied)
        {
            return denied;
        }

        var email = dto.Email.Trim();
        if (!string.Equals(owner!.Email, email, StringComparison.OrdinalIgnoreCase) &&
            await unitOfWork.PetOwners.AnyAsync(o => o.Email == email && o.PetOwnerId != id, ct))
        {
            return Result<PetOwnerDto>.Conflict("A pet owner with this email already exists.");
        }

        owner.Apply(dto);
        await unitOfWork.SaveChangesAsync(ct);
        return owner.ToDto();
    }

    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var owner = await unitOfWork.PetOwners.GetByIdAsync(id, ct);
        if (CheckAccess(owner, id) is { } denied)
        {
            return Result.Failure(denied.Error!, denied.ErrorType);
        }

        unitOfWork.PetOwners.SoftDelete(owner!);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Pet owner {OwnerId} deleted", id);
        return Result.Success();
    }

    public async Task<Result<WalletBalanceDto>> AddFundsAsync(int id, AddFundsDto dto, CancellationToken ct = default)
    {
        // Moving money in is an admin action until real payments exist (phase 4). Before this, an owner could
        // top up their own wallet with any amount, for free.
        if (!currentUser.IsAdmin())
        {
            return Result<WalletBalanceDto>.Forbidden("Only an administrator can add funds.");
        }

        var owner = await unitOfWork.PetOwners.GetByIdAsync(id, ct);
        if (owner is not { IsActive: true })
        {
            return Result<WalletBalanceDto>.NotFound($"Pet owner with ID {id} not found");
        }

        owner.TopUp(dto.Amount, string.IsNullOrWhiteSpace(dto.Reference) ? "Manual top-up" : dto.Reference.Trim(), clock.GetUtcNow().UtcDateTime);
        await unitOfWork.SaveChangesAsync(ct); // the xmin concurrency token rejects a concurrent balance change
        logger.LogInformation("Added {Amount} to wallet of owner {OwnerId}", dto.Amount, id);
        return new WalletBalanceDto { Wallet = owner.Wallet };
    }

    public async Task<Result<OwnerPaymentSummaryDto>> GetPaymentSummaryAsync(int id, CancellationToken ct = default)
    {
        var owner = await unitOfWork.PetOwners.GetByIdAsync(id, ct);
        if (CheckAccess(owner, id) is { } denied)
        {
            return denied.As<OwnerPaymentSummaryDto>();
        }

        var summary = await unitOfWork.Payments.GetOwnerPaymentSummaryAsync(id);
        return summary.ToDto();
    }

    public async Task<Result<PagedResult<WalletTransactionDto>>> GetWalletTransactionsAsync(int id, int page, int pageSize,
        CancellationToken ct = default)
    {
        var owner = await unitOfWork.PetOwners.GetByIdAsync(id, ct);
        var allowed = currentUser.IsAdmin() || (currentUser.IsPetOwner() && currentUser.PetOwnerId == id);
        if (owner is not { IsActive: true } || !allowed)
        {
            return Result<PagedResult<WalletTransactionDto>>.NotFound($"Pet owner with ID {id} not found");
        }

        // Ids grow with time, so id order is newest-first without ties.
        var paged = await unitOfWork.WalletTransactions.GetPagedAsync(page, Math.Clamp(pageSize, 1, 100),
            t => t.PetOwnerId == id, t => t.WalletTransactionId, ascending: false, ct);
        return new PagedResult<WalletTransactionDto>(paged.Items.Select(t => t.ToDto()).ToList(), paged.TotalCount, paged.Page, paged.PageSize);
    }

    // ------------------------------------------------------------------ helpers

    /// <summary>Null when the current user may access the profile; owners may only access their own.</summary>
    /// <summary>An owner as listed or found by search: vets use these to look owners up, without the wallet.</summary>
    private PetOwnerDto ForDirectory(PetOwner owner) =>
        currentUser.IsAdmin() ? owner.ToDto() : owner.ToDto() with { Wallet = null };

    private Result<PetOwnerDto>? CheckAccess(PetOwner? owner, int id) =>
        owner is not { IsActive: true } || currentUser.IsOtherOwner(owner.PetOwnerId)
            ? Result<PetOwnerDto>.NotFound($"Pet owner with ID {id} not found")
            : null;
}

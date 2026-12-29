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
        // Admins see every owner, a vet their clients (owners of pets they have an appointment with), a pet owner
        // only themselves: see CareScope.
        var paged = await unitOfWork.PetOwners.GetPagedAsync(page, pageSize,
            predicate: currentUser.ToCareScope().Owners.And(o => o.IsActive), orderBy: o => o.OwnerName, cancellationToken: ct);

        return new PagedResult<PetOwnerDto>(paged.Items.Select(ForDirectory).ToList(), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<PetOwnerDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var owner = await unitOfWork.PetOwners.GetByIdAsync(id, ct);
        return await CheckReadAccessAsync(owner, id, ct) ?? Result<PetOwnerDto>.Success(ForViewer(owner!.ToDto()));
    }

    public async Task<Result<PetOwnerWithPetsDto>> GetWithPetsAsync(int id, CancellationToken ct = default)
    {
        var owner = await unitOfWork.PetOwners.GetWithPetsAsync(id);
        if (await CheckReadAccessAsync(owner, id, ct) is { } denied)
        {
            return denied.As<PetOwnerWithPetsDto>();
        }

        var dto = owner!.ToWithPetsDto();
        var scope = currentUser.ToCareScope();
        if (!scope.All)
        {
            // A vet sees the pets they treat, not the owner's other animals.
            var visible = (await unitOfWork.Pets.GetByOwnerIdAsync(id, scope)).Select(p => p.PetId).ToHashSet();
            dto = dto with { Pets = dto.Pets.Where(p => visible.Contains(p.PetId)).ToList() };
        }

        return ForViewer(dto);
    }

    public async Task<Result<IReadOnlyList<PetOwnerDto>>> SearchAsync(string term, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(term))
        {
            return Result<IReadOnlyList<PetOwnerDto>>.Failure("Search term is required", ErrorType.Validation);
        }

        var owners = await unitOfWork.PetOwners.SearchAsync(term.Trim(), currentUser.ToCareScope());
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
        if (owner is not { IsActive: true } || !currentUser.IsSelfOrAdmin(id))
        {
            return Result<OwnerPaymentSummaryDto>.NotFound($"Pet owner with ID {id} not found");
        }

        var summary = await unitOfWork.Payments.GetOwnerPaymentSummaryAsync(id);
        return summary.ToDto();
    }

    public async Task<Result<PagedResult<WalletTransactionDto>>> GetWalletTransactionsAsync(int id, int page, int pageSize,
        CancellationToken ct = default)
    {
        var owner = await unitOfWork.PetOwners.GetByIdAsync(id, ct);
        if (owner is not { IsActive: true } || !currentUser.IsSelfOrAdmin(id))
        {
            return Result<PagedResult<WalletTransactionDto>>.NotFound($"Pet owner with ID {id} not found");
        }

        // Ids grow with time, so id order is newest-first without ties.
        var paged = await unitOfWork.WalletTransactions.GetPagedAsync(page, Math.Clamp(pageSize, 1, 100),
            t => t.PetOwnerId == id, t => t.WalletTransactionId, ascending: false, ct);
        return new PagedResult<WalletTransactionDto>(paged.Items.Select(t => t.ToDto()).ToList(), paged.TotalCount, paged.Page, paged.PageSize);
    }

    // ------------------------------------------------------------------ helpers

    /// <summary>An owner as listed or found by search: vets use these to look their clients up, without the wallet.</summary>
    private PetOwnerDto ForDirectory(PetOwner owner) => ForViewer(owner.ToDto());

    /// <summary>The wallet balance is shown only to the owner themselves and to admins.</summary>
    private T ForViewer<T>(T dto) where T : PetOwnerDto =>
        currentUser.IsSelfOrAdmin(dto.PetOwnerId) ? dto : dto with { Wallet = null };

    /// <summary>
    /// Null when the current user may change the profile: the owner themselves or an admin. Others are told it
    /// doesn't exist, so ids can't be probed.
    /// </summary>
    private Result<PetOwnerDto>? CheckAccess(PetOwner? owner, int id) =>
        owner is not { IsActive: true } || !currentUser.IsSelfOrAdmin(owner.PetOwnerId)
            ? Result<PetOwnerDto>.NotFound($"Pet owner with ID {id} not found")
            : null;

    /// <summary>Null when the current user may see the profile: the owner is in their <see cref="CareScope"/>.</summary>
    private async Task<Result<PetOwnerDto>?> CheckReadAccessAsync(PetOwner? owner, int id, CancellationToken ct)
    {
        if (owner is not { IsActive: true })
        {
            return Result<PetOwnerDto>.NotFound($"Pet owner with ID {id} not found");
        }

        var scope = currentUser.ToCareScope();
        var visible = scope.All || await unitOfWork.PetOwners.AnyAsync(scope.Owners.And(o => o.PetOwnerId == id), ct);
        return visible ? null : Result<PetOwnerDto>.NotFound($"Pet owner with ID {id} not found");
    }
}

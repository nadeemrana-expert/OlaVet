// =============================================
// File: OlaVet.Application/Services/Interfaces/IPetOwnerService.cs
// =============================================

using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Payment;
using OlaVet.Application.DTOs.PetOwner;
using OlaVet.Domain.Common;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>Pet-owner profiles. A pet owner can only see and change their own profile.</summary>
public interface IPetOwnerService
{
    Task<Result<PagedResult<PetOwnerDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default);
    Task<Result<PetOwnerDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<PetOwnerWithPetsDto>> GetWithPetsAsync(int id, CancellationToken ct = default);
    Task<Result<IReadOnlyList<PetOwnerDto>>> SearchAsync(string term, CancellationToken ct = default);
    Task<Result<PetOwnerDto>> CreateAsync(CreatePetOwnerDto dto, CancellationToken ct = default);
    Task<Result<PetOwnerDto>> UpdateAsync(int id, UpdatePetOwnerDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);

    /// <summary>Admin-only manual top-up. Writes a wallet ledger entry together with the new balance.</summary>
    Task<Result<WalletBalanceDto>> AddFundsAsync(int id, AddFundsDto dto, CancellationToken ct = default);

    Task<Result<OwnerPaymentSummaryDto>> GetPaymentSummaryAsync(int id, CancellationToken ct = default);

    /// <summary>The owner's wallet ledger, newest first. Only the owner and admins.</summary>
    Task<Result<PagedResult<WalletTransactionDto>>> GetWalletTransactionsAsync(int id, int page, int pageSize, CancellationToken ct = default);
}

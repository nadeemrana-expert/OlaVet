// =============================================
// File: OlaVet.Application/DTOs/PetOwner/PetOwnerDto.cs
// Request and response shapes for pet owners (the JSON contract the frontend uses).
// =============================================

namespace OlaVet.Application.DTOs.PetOwner;

public record PetOwnerDto
{
    public int PetOwnerId { get; init; }
    public string OwnerName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string ContactNumber { get; init; } = string.Empty;
    public string? HomeAddress { get; init; }
    public DateOnly? DateOfBirth { get; init; }

    /// <summary>Derived from <see cref="DateOfBirth"/>.</summary>
    public int? Age { get; init; }

    public string? Gender { get; init; }

    /// <summary>
    /// The wallet balance; null in the owner directory (list and search) unless the caller is an admin, since
    /// vets may look owners up but an owner's money is not theirs to see.
    /// </summary>
    public decimal? Wallet { get; init; }
    public bool IsActive { get; init; }
    public DateTime CreatedDate { get; init; }
}

/// <summary>GET /petowners/{id}/with-pets</summary>
public record PetOwnerWithPetsDto : PetOwnerDto
{
    public IReadOnlyList<PetSummaryDto> Pets { get; init; } = [];
}

public record PetSummaryDto
{
    public int PetId { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Species { get; init; } = string.Empty;
    public string? Breed { get; init; }
    public int? Age { get; init; }
}

/// <summary>POST /petowners (admin): creates an owner profile without a login account.</summary>
public record CreatePetOwnerDto
{
    public string OwnerName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string ContactNumber { get; init; } = string.Empty;
    public string? HomeAddress { get; init; }
    public DateOnly? DateOfBirth { get; init; }
    public string? Gender { get; init; }

    /// <summary>Opening wallet balance; recorded as a top-up in the wallet ledger.</summary>
    public decimal InitialWalletBalance { get; init; }
}

/// <summary>PUT /petowners/{id}: replaces the owner's details (send every field).</summary>
public record UpdatePetOwnerDto
{
    public string OwnerName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string ContactNumber { get; init; } = string.Empty;
    public string? HomeAddress { get; init; }
    public DateOnly? DateOfBirth { get; init; }
    public string? Gender { get; init; }
}

/// <summary>POST /petowners/{id}/add-funds (admin): a manual wallet top-up.</summary>
public record AddFundsDto
{
    public decimal Amount { get; init; }

    /// <summary>Why the money was added, e.g. "Cash deposit at reception".</summary>
    public string? Reference { get; init; }
}

public record WalletBalanceDto
{
    public decimal Wallet { get; init; }
}

public record OwnerPaymentSummaryDto
{
    public decimal TotalVetPayments { get; init; }
    public decimal TotalLabPayments { get; init; }
    public decimal TotalStorePayments { get; init; }
    public decimal GrandTotal { get; init; }
    public int TotalTransactions { get; init; }
}

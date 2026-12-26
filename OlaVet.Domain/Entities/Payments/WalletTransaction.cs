// =============================================
// File: OlaVet.Domain/Entities/Payments/WalletTransaction.cs
// Append-only ledger of wallet balance changes
// =============================================

using OlaVet.Domain.Enums;

namespace OlaVet.Domain.Entities;

/// <summary>
/// One entry in a pet owner's wallet ledger. Rows are only ever inserted, never updated or deleted,
/// so the balance history can always be audited. <see cref="PetOwner.Wallet"/> is the running total.
/// </summary>
public class WalletTransaction
{
    public int WalletTransactionId { get; set; }
    public int PetOwnerId { get; set; }
    public WalletTransactionType Type { get; set; }

    /// <summary>Signed amount: positive for top-ups and refunds, negative for payments.</summary>
    public decimal Amount { get; set; }

    /// <summary>The wallet balance immediately after this transaction.</summary>
    public decimal BalanceAfter { get; set; }

    /// <summary>Human-readable reference, e.g. "VetAppointment #42".</summary>
    public string? Reference { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public virtual PetOwner PetOwner { get; set; } = null!;
}

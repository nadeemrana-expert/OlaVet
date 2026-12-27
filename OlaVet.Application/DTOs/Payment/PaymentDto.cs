// =============================================
// File: OlaVet.Application/DTOs/Payment/PaymentDto.cs
// =============================================

namespace OlaVet.Application.DTOs.Payment;

/// <summary>What was paid for an appointment or order, from the owner's wallet.</summary>
public record PaymentInfoDto
{
    public decimal Amount { get; init; }
    public DateTime PaidAt { get; init; }
    public string PaymentMethod { get; init; } = string.Empty;
    public string? TransactionId { get; init; }

    /// <summary>Set when the amount went back to the wallet (rejected or cancelled).</summary>
    public DateTime? RefundedAt { get; init; }
}

/// <summary>One line of an owner's wallet ledger.</summary>
public record WalletTransactionDto
{
    public int WalletTransactionId { get; init; }

    /// <summary>TopUp, Payment or Refund.</summary>
    public string Type { get; init; } = string.Empty;

    /// <summary>Signed: negative for payments.</summary>
    public decimal Amount { get; init; }
    public decimal BalanceAfter { get; init; }
    public string? Reference { get; init; }
    public DateTime CreatedAt { get; init; }
}

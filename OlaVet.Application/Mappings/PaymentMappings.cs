using OlaVet.Application.DTOs.Payment;
using OlaVet.Domain.Entities;

namespace OlaVet.Application.Mappings;

public static class PaymentMappings
{
    public static PaymentInfoDto ToDto(this VetPayment p) => Info(p.Amount, p.PaymentDateTime, p.PaymentMethod.ToString(), p.TransactionId, p.RefundedAt);
    public static PaymentInfoDto ToDto(this LabPayment p) => Info(p.Amount, p.PaymentDateTime, p.PaymentMethod.ToString(), p.TransactionId, p.RefundedAt);
    public static PaymentInfoDto ToDto(this StorePayment p) => Info(p.Amount, p.PaymentDateTime, p.PaymentMethod.ToString(), p.TransactionId, p.RefundedAt);

    public static WalletTransactionDto ToDto(this WalletTransaction t) => new()
    {
        WalletTransactionId = t.WalletTransactionId,
        Type = t.Type.ToString(),
        Amount = t.Amount,
        BalanceAfter = t.BalanceAfter,
        Reference = t.Reference,
        CreatedAt = t.CreatedAt,
    };

    private static PaymentInfoDto Info(decimal amount, DateTime paidAt, string method, string? transactionId, DateTime? refundedAt) => new()
    {
        Amount = amount, PaidAt = paidAt, PaymentMethod = method, TransactionId = transactionId, RefundedAt = refundedAt,
    };
}

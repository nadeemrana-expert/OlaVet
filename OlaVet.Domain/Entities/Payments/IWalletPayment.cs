namespace OlaVet.Domain.Entities;

/// <summary>
/// What vet, lab and store payments have in common: an amount taken from an owner's wallet, which a
/// cancellation can give back. A refunded payment stays (for the record) but no longer counts as revenue.
/// </summary>
public interface IWalletPayment
{
    int PetOwnerId { get; }
    decimal Amount { get; }
    DateTime PaymentDateTime { get; }

    /// <summary>When the amount went back to the owner's wallet; null while the payment stands.</summary>
    DateTime? RefundedAt { get; set; }
}

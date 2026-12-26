namespace OlaVet.Domain.Enums;

public enum WalletTransactionType
{
    /// <summary>Money added to the wallet (positive amount).</summary>
    TopUp,

    /// <summary>Money spent on an appointment, lab test or order (negative amount).</summary>
    Payment,

    /// <summary>Money returned after a cancellation (positive amount).</summary>
    Refund,
}

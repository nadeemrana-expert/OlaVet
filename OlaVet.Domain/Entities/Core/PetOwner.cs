// =============================================
// File: OlaVet.Domain/Entities/PetOwner.cs
// Pet owner (customer) entity
// =============================================

using OlaVet.Domain.Common;
using OlaVet.Domain.Enums;

namespace OlaVet.Domain.Entities;

/// <summary>
/// Pet owner - the customer who uses OlaVet services
/// </summary>
public class PetOwner : BaseEntity
{
    // Primary Key
    public int PetOwnerId { get; set; }

    // Basic Information
    public string OwnerName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string ContactNumber { get; set; } = string.Empty;
    public string? HomeAddress { get; set; }
    public DateOnly? DateOfBirth { get; set; }

    /// <summary>Derived from <see cref="DateOfBirth"/>; not stored.</summary>
    public int? Age => AgeCalculator.YearsOld(DateOfBirth);
    public string? Gender { get; set; }

    // Wallet for storing balance
    /// <summary>
    /// Current wallet balance: a cached running total of <see cref="WalletTransactions"/>.
    /// Always change it together with a new <see cref="WalletTransaction"/> row in the same SaveChanges;
    /// the row-version concurrency token stops two concurrent requests from both spending the same money.
    /// </summary>
    public decimal Wallet { get; set; } = 0;

    public DateTime RegistrationDate { get; set; } = DateTime.UtcNow;

    // =============================================
    // WALLET
    // =============================================
    // The only ways to change the balance: each writes the matching ledger row, so Wallet always equals
    // the sum of WalletTransactions.

    public bool CanAfford(decimal amount) => amount <= Wallet;

    /// <summary>Takes <paramref name="amount"/> from the wallet. Check <see cref="CanAfford"/> first.</summary>
    public WalletTransaction Pay(decimal amount, string reference, DateTime at)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(amount);
        if (!CanAfford(amount))
        {
            throw new InvalidOperationException($"Wallet balance {Wallet} doesn't cover {amount}.");
        }

        return Record(WalletTransactionType.Payment, -amount, reference, at);
    }

    /// <summary>Gives back a payment's amount and marks the payment refunded. Refunding twice is a no-op.</summary>
    public WalletTransaction? Refund(IWalletPayment payment, string reference, DateTime at)
    {
        if (payment.PetOwnerId != PetOwnerId)
        {
            throw new InvalidOperationException("A payment can only be refunded to the owner who made it.");
        }

        if (payment.RefundedAt is not null)
        {
            return null;
        }

        payment.RefundedAt = at;
        return Record(WalletTransactionType.Refund, payment.Amount, reference, at);
    }

    /// <summary>Adds money to the wallet (an admin top-up until card payments exist).</summary>
    public WalletTransaction TopUp(decimal amount, string reference, DateTime at)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(amount);
        return Record(WalletTransactionType.TopUp, amount, reference, at);
    }

    private WalletTransaction Record(WalletTransactionType type, decimal signedAmount, string reference, DateTime at)
    {
        Wallet += signedAmount;
        var entry = new WalletTransaction
        {
            Type = type, Amount = signedAmount, BalanceAfter = Wallet, Reference = reference, CreatedAt = at, PetOwner = this,
        };
        WalletTransactions.Add(entry);
        return entry;
    }

    // =============================================
    // NAVIGATION PROPERTIES (Relationships)
    // =============================================
    // These allow EF Core to automatically load related data

    /// <summary>
    /// All pets owned by this owner
    /// EF Core convention: ICollection for one-to-many
    /// </summary>
    public virtual ICollection<Pet> Pets { get; set; } = new List<Pet>();
    public virtual ICollection<WalletTransaction> WalletTransactions { get; set; } = new List<WalletTransaction>();

    /// <summary>
    /// All vet appointments booked by this owner
    /// </summary>
    public virtual ICollection<VetAppointment> VetAppointments { get; set; } = new List<VetAppointment>();

    /// <summary>
    /// All lab appointments booked
    /// </summary>
    public virtual ICollection<LabAppointment> LabAppointments { get; set; } = new List<LabAppointment>();

    /// <summary>
    /// All medicine orders placed
    /// </summary>
    public virtual ICollection<MedicineOrder> MedicineOrders { get; set; } = new List<MedicineOrder>();

    /// <summary>
    /// Medical records for their pets
    /// </summary>
    public virtual ICollection<MedicalRecord> MedicalRecords { get; set; } = new List<MedicalRecord>();

    /// <summary>
    /// Reviews left for vets
    /// </summary>
    public virtual ICollection<VetReview> VetReviews { get; set; } = new List<VetReview>();

    /// <summary>
    /// Reviews left for labs
    /// </summary>
    public virtual ICollection<LabReview> LabReviews { get; set; } = new List<LabReview>();

    /// <summary>
    /// Reviews left for stores
    /// </summary>
    public virtual ICollection<StoreReview> StoreReviews { get; set; } = new List<StoreReview>();

    /// <summary>
    /// Payment history for vet services
    /// </summary>
    public virtual ICollection<VetPayment> VetPayments { get; set; } = new List<VetPayment>();

    /// <summary>
    /// Payment history for lab services
    /// </summary>
    public virtual ICollection<LabPayment> LabPayments { get; set; } = new List<LabPayment>();

    /// <summary>
    /// Payment history for store purchases
    /// </summary>
    public virtual ICollection<StorePayment> StorePayments { get; set; } = new List<StorePayment>();
}

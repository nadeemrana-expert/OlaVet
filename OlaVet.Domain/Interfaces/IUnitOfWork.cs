// =============================================
// File: OlaVet.Domain/Interfaces/IUnitOfWork.cs
// Unit of Work pattern - manages transactions
// =============================================

using OlaVet.Domain.Entities;
using OlaVet.Domain.Entities.Lookups;

namespace OlaVet.Domain.Interfaces;

/// <summary>
/// Unit of Work pattern - coordinates repository operations within a transaction
/// </summary>
public interface IUnitOfWork : IDisposable
{
    // =============================================
    // REPOSITORY PROPERTIES
    // =============================================
    // Access to all repositories through Unit of Work
    
    IPetOwnerRepository PetOwners { get; }
    IVetRepository Vets { get; }
    IPetRepository Pets { get; }
    IVetAppointmentRepository VetAppointments { get; }
    ILabRepository Labs { get; }
    ILabAppointmentRepository LabAppointments { get; }
    IStoreRepository Stores { get; }
    IMedicineRepository Medicines { get; }
    IMedicineOrderRepository MedicineOrders { get; }
    IMedicalRecordRepository MedicalRecords { get; }
    IPaymentRepository Payments { get; }
    IReviewRepository Reviews { get; }
    IUserRepository Users { get; }
    IRoleRepository Roles { get; }
    IRepository<MedicineType> MedicineTypes { get; }
    IRepository<LabTest> LabTests { get; }
    IRepository<LabTestSetting> LabTestSettings { get; }
    IRepository<WalletTransaction> WalletTransactions { get; }
    IStoredFileRepository Files { get; }
    
    // =============================================
    // TRANSACTION METHODS
    // =============================================
    
    /// <summary>
    /// Save all changes to the database
    /// Returns number of affected rows
    /// </summary>
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    

    /// <summary>
    /// Runs <paramref name="work"/> (which may call SaveChangesAsync several times) in one database transaction.
    /// It goes through EF Core's execution strategy, so on a transient failure the whole unit is retried, not
    /// half of it. A single SaveChangesAsync is already atomic; use this only for multi-step work.
    /// </summary>
    Task ExecuteInTransactionAsync(Func<CancellationToken, Task> work, CancellationToken cancellationToken = default);
}
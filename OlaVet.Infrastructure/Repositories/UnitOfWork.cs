// =============================================
// File: OlaVet.Infrastructure/Repositories/UnitOfWork.cs
// Unit of Work - coordinates all repositories and transactions
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Entities.Lookups;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;

namespace OlaVet.Infrastructure.Repositories;

/// <summary>
/// Unit of Work implementation - manages repositories and transactions
/// </summary>
public class UnitOfWork : IUnitOfWork
{
    private readonly OlaVetDbContext _context;
    
    // =============================================
    // LAZY INITIALIZATION OF REPOSITORIES
    // =============================================
    // Repositories are created only when accessed (better performance)
    
    private IPetOwnerRepository? _petOwners;
    private IVetRepository? _vets;
    private IPetRepository? _pets;
    private IVetAppointmentRepository? _vetAppointments;
    private ILabRepository? _labs;
    private ILabAppointmentRepository? _labAppointments;
    private IStoreRepository? _stores;
    private IMedicineRepository? _medicines;
    private IMedicineOrderRepository? _medicineOrders;
    private IMedicalRecordRepository? _medicalRecords;
    private IPaymentRepository? _payments;
    private IReviewRepository? _reviews;
    private IUserRepository? _users;
    private IRoleRepository? _roles;
    private IRepository<MedicineType>? _medicineTypes;
    private IRepository<LabTest>? _labTests;
    private IRepository<LabTestSetting>? _labTestSettings;
    private IRepository<WalletTransaction>? _walletTransactions;
    private IStoredFileRepository? _files;
    
    public UnitOfWork(OlaVetDbContext context)
    {
        _context = context;
    }
    
    // =============================================
    // REPOSITORY PROPERTIES
    // =============================================
    // Lazy initialization pattern - create only when needed
    
    public IPetOwnerRepository PetOwners => 
        _petOwners ??= new PetOwnerRepository(_context);
    
    public IVetRepository Vets => 
        _vets ??= new VetRepository(_context);
    
    public IPetRepository Pets => 
        _pets ??= new PetRepository(_context);
    
    public IVetAppointmentRepository VetAppointments => 
        _vetAppointments ??= new VetAppointmentRepository(_context);
    
    public ILabRepository Labs => 
        _labs ??= new LabRepository(_context);
    
    public ILabAppointmentRepository LabAppointments => 
        _labAppointments ??= new LabAppointmentRepository(_context);
    
    public IStoreRepository Stores => 
        _stores ??= new StoreRepository(_context);
    
    public IMedicineRepository Medicines => 
        _medicines ??= new MedicineRepository(_context);
    
    public IMedicineOrderRepository MedicineOrders => 
        _medicineOrders ??= new MedicineOrderRepository(_context);
    
    public IMedicalRecordRepository MedicalRecords => 
        _medicalRecords ??= new MedicalRecordRepository(_context);
    
    public IPaymentRepository Payments => 
        _payments ??= new PaymentRepository(_context);
    
    public IReviewRepository Reviews => 
        _reviews ??= new ReviewRepository(_context);
    
    public IUserRepository Users => 
        _users ??= new UserRepository(_context);
    
    public IRoleRepository Roles => 
        _roles ??= new RoleRepository(_context);

    public IRepository<MedicineType> MedicineTypes =>
        _medicineTypes ??= new Repository<MedicineType>(_context);

    public IRepository<LabTest> LabTests =>
        _labTests ??= new Repository<LabTest>(_context);

    public IRepository<LabTestSetting> LabTestSettings =>
        _labTestSettings ??= new Repository<LabTestSetting>(_context);

    public IRepository<WalletTransaction> WalletTransactions =>
        _walletTransactions ??= new Repository<WalletTransaction>(_context);

    public IStoredFileRepository Files => _files ??= new StoredFileRepository(_context);
    
    // =============================================
    // TRANSACTION METHODS
    // =============================================
    
    /// <summary>
    /// Save all changes to the database. Exceptions are not wrapped: the API maps
    /// DbUpdateException (unique / foreign-key violations) and concurrency conflicts to 409.
    /// </summary>
    public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) =>
        _context.SaveChangesAsync(cancellationToken);
    
    /// <summary>
    /// Runs multi-step work in one database transaction. The work goes through EF Core's execution
    /// strategy, so the whole unit (not single statements) is retried on a transient failure; the
    /// work must therefore be safe to run again (re-read what it needs inside the delegate).
    /// Providers without transactions (the in-memory test database) just run the work.
    /// </summary>
    public async Task ExecuteInTransactionAsync(Func<CancellationToken, Task> work, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(work);

        if (!_context.Database.IsRelational())
        {
            await work(cancellationToken);
            return;
        }

        var strategy = _context.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async ct =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(ct);
            await work(ct);
            await _context.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }, cancellationToken);
    }

    // =============================================
    // DISPOSE PATTERN
    // =============================================
    
    public void Dispose()
    {
        _context.Dispose();
    }
}

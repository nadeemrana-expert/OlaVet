// =============================================
// SIMPLE REPOSITORY IMPLEMENTATIONS
// (For entities that don't need custom methods)
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;

using OlaVet.Domain.Enums;
namespace OlaVet.Infrastructure.Repositories;

public class LabRepository : Repository<Lab>, ILabRepository
{
    public LabRepository(OlaVetDbContext context) : base(context) { }

    public async Task<IEnumerable<LabAppointment>> GetRecentAppointmentsAsync(int labId, int? petOwnerId, int take)
    {
        // Only the rows that are shown, filtered and limited in SQL (it used to load every appointment of the lab).
        return await _context.LabAppointments
            .Include(a => a.Pet)
            .Include(a => a.PetOwner)
            .Where(a => a.LabId == labId && (petOwnerId == null || a.PetOwnerId == petOwnerId))
            .OrderByDescending(a => a.AppointmentDateTime)
            .Take(take)
            .AsNoTracking()
            .ToListAsync();
    }

    public Task<int> CountAppointmentsAsync(int labId, int? petOwnerId) =>
        _context.LabAppointments.CountAsync(a => a.LabId == labId && (petOwnerId == null || a.PetOwnerId == petOwnerId));

    public async Task<IEnumerable<Lab>> SearchAsync(string searchTerm, bool includeClosed)
    {
        var term = searchTerm.ToLower();
        return await _context.Labs
            .Where(l => (l.IsActive || includeClosed) &&
                       (l.LabName.ToLower().Contains(term) ||
                        (l.LabAddress != null && l.LabAddress.ToLower().Contains(term)) ||
                        (l.Specialization != null && l.Specialization.ToLower().Contains(term))))
            .OrderBy(l => l.LabName)
            .Take(50)
            .AsNoTracking()
            .ToListAsync();
    }

    public async Task<IEnumerable<Lab>> GetBySpecializationAsync(string specialization)
    {
        var term = specialization.ToLower();
        return await _context.Labs
            .Where(l => l.IsActive && l.Specialization != null && l.Specialization.ToLower().Contains(term))
            .OrderBy(l => l.LabName)
            .AsNoTracking()
            .ToListAsync();
    }

    public async Task<IEnumerable<Lab>> GetTopRatedAsync(int count = 10)
    {
        var rankedIds = await _context.LabReviews
            .Where(r => r.Lab.IsActive) // before the count: a closed one mustn't take a place
            .GroupBy(r => r.LabId)
            .Select(g => new { LabId = g.Key, AvgRating = g.Average(r => r.Rating), Count = g.Count() })
            .OrderByDescending(x => x.AvgRating).ThenByDescending(x => x.Count)
            .Take(count)
            .Select(x => x.LabId)
            .ToListAsync();

        var labs = await _context.Labs.Where(l => rankedIds.Contains(l.LabId)).AsNoTracking().ToListAsync();
        return labs.OrderBy(l => rankedIds.IndexOf(l.LabId)); // SQL "IN" doesn't preserve the ranking
    }
}

public class LabAppointmentRepository : Repository<LabAppointment>, ILabAppointmentRepository
{
    public LabAppointmentRepository(OlaVetDbContext context) : base(context) { }

    public async Task<LabAppointment?> GetWithDetailsAsync(int appointmentId)
    {
        return await _context.LabAppointments
            .Include(a => a.Pet)
            .Include(a => a.PetOwner)
            .Include(a => a.Lab)
            .Include(a => a.LabAppointmentTests)
                .ThenInclude(t => t.LabTest)
            .Include(a => a.LabAppointmentTests)
                .ThenInclude(t => t.ResultFile)
            .Include(a => a.LabPayment)
            .Include(a => a.LabReview)
            .FirstOrDefaultAsync(a => a.LabAppointmentId == appointmentId);
    }

    public async Task<PagedResult<LabAppointment>> GetPagedAsync(LabAppointmentFilter filter, int page, int pageSize,
        bool newestFirst, CancellationToken cancellationToken = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = Filter(filter);
        var total = await query.CountAsync(cancellationToken);
        var ordered = newestFirst
            ? query.OrderByDescending(a => a.AppointmentDateTime).ThenByDescending(a => a.LabAppointmentId)
            : query.OrderBy(a => a.AppointmentDateTime).ThenBy(a => a.LabAppointmentId);
        var items = await WithSummary(ordered)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<LabAppointment>(items, total, page, pageSize);
    }

    public async Task<IReadOnlyList<LabAppointment>> ListAsync(LabAppointmentFilter filter, CancellationToken cancellationToken = default)
    {
        var ordered = Filter(filter).OrderBy(a => a.AppointmentDateTime).ThenBy(a => a.LabAppointmentId);
        return await WithSummary(ordered).ToListAsync(cancellationToken);
    }

    private IQueryable<LabAppointment> Filter(LabAppointmentFilter f) => _dbSet.AsNoTracking().Apply(f, _context);

    private static IQueryable<LabAppointment> WithSummary(IQueryable<LabAppointment> query) =>
        query.Include(a => a.Pet).Include(a => a.PetOwner).Include(a => a.Lab)
            .Include(a => a.LabAppointmentTests).ThenInclude(t => t.LabTest)
            .Include(a => a.LabAppointmentTests).ThenInclude(t => t.ResultFile);

    public async Task<IEnumerable<LabAppointment>> GetByLabAndDateAsync(int labId, DateTime date)
    {
        return await _context.LabAppointments
            .Include(a => a.Pet)
            .Include(a => a.PetOwner)
            .Where(a => a.LabId == labId && a.AppointmentDateTime.Date == date.Date)
            .OrderBy(a => a.AppointmentDateTime)
            .ToListAsync();
    }

    public async Task<IEnumerable<LabAppointment>> GetByOwnerIdAsync(int ownerId)
    {
        return await _context.LabAppointments
            .Include(a => a.Lab)
            .Include(a => a.Pet)
            .Where(a => a.PetOwnerId == ownerId)
            .OrderByDescending(a => a.AppointmentDateTime)
            .ToListAsync();
    }

    public async Task<IEnumerable<LabAppointment>> GetByPetIdAsync(int petId)
    {
        return await _context.LabAppointments
            .Include(a => a.Lab)
            .Where(a => a.PetId == petId)
            .OrderByDescending(a => a.AppointmentDateTime)
            .ToListAsync();
    }

    public async Task<IEnumerable<LabAppointment>> GetUpcomingAsync(int days = 7)
    {
        var endDate = DateTime.UtcNow.AddDays(days);
        return await _context.LabAppointments
            .Include(a => a.Pet)
            .Include(a => a.PetOwner)
            .Include(a => a.Lab)
            .Where(a => a.AppointmentDateTime >= DateTime.UtcNow &&
                       a.AppointmentDateTime <= endDate &&
                       a.Status != AppointmentStatus.Cancelled)
            .OrderBy(a => a.AppointmentDateTime)
            .ToListAsync();
    }

    public async Task<IEnumerable<LabAppointment>> GetCompletedWithResultsAsync()
    {
        return await _context.LabAppointments
            .Include(a => a.LabAppointmentTests)
                .ThenInclude(t => t.LabTest)
            .Where(a => a.Status == AppointmentStatus.Completed &&
                       a.LabAppointmentTests.Any(t => t.TestResult != null))
            .ToListAsync();
    }

    public async Task<IEnumerable<LabAppointment>> GetAwaitingResultsAsync()
    {
        return await _context.LabAppointments
            .Include(a => a.Pet)
            .Include(a => a.Lab)
            .Include(a => a.LabAppointmentTests)
            .Where(a => a.Status == AppointmentStatus.Completed &&
                       a.LabAppointmentTests.Any(t => t.TestResult == null))
            .ToListAsync();
    }
}

public class StoreRepository : Repository<Store>, IStoreRepository
{
    public StoreRepository(OlaVetDbContext context) : base(context) { }

    public async Task<Store?> GetWithInventoryAsync(int storeId)
    {
        return await _context.Stores
            .Include(s => s.Inventories.OrderBy(i => i.Medicine.MedicineName))
                .ThenInclude(i => i.Medicine)
            .FirstOrDefaultAsync(s => s.StoreId == storeId);
    }

    public async Task<IEnumerable<Store>> SearchAsync(string searchTerm, bool includeClosed)
    {
        var term = searchTerm.ToLower();
        return await _context.Stores
            .Where(s => (s.IsActive || includeClosed) &&
                       (s.StoreName.ToLower().Contains(term) ||
                        (s.StoreAddress != null && s.StoreAddress.ToLower().Contains(term))))
            .OrderBy(s => s.StoreName)
            .Take(50)
            .AsNoTracking()
            .ToListAsync();
    }

    public async Task<IEnumerable<Store>> GetStoresWithMedicineAsync(int medicineId)
    {
        return await _context.Stores
            .Where(s => s.IsActive && s.Inventories.Any(i => i.MedicineId == medicineId && i.Quantity > 0))
            .OrderBy(s => s.StoreName)
            .AsNoTracking()
            .ToListAsync();
    }

    public async Task<IEnumerable<Store>> GetTopRatedAsync(int count = 10)
    {
        var rankedIds = await _context.StoreReviews
            .Where(r => r.Store.IsActive) // before the count: a closed one mustn't take a place
            .GroupBy(r => r.StoreId)
            .Select(g => new { StoreId = g.Key, AvgRating = g.Average(r => r.Rating), Count = g.Count() })
            .OrderByDescending(x => x.AvgRating).ThenByDescending(x => x.Count)
            .Take(count)
            .Select(x => x.StoreId)
            .ToListAsync();

        var stores = await _context.Stores.Where(s => rankedIds.Contains(s.StoreId)).AsNoTracking().ToListAsync();
        return stores.OrderBy(s => rankedIds.IndexOf(s.StoreId)); // SQL "IN" doesn't preserve the ranking
    }

    public async Task<IEnumerable<Store>> GetOpenStoresAsync(TimeOnly localTime)
    {
        return await _context.Stores
            .Where(s => s.IsActive && s.OpeningTime.HasValue && s.ClosingTime.HasValue &&
                       (s.OpeningTime.Value <= s.ClosingTime.Value
                           ? s.OpeningTime.Value <= localTime && s.ClosingTime.Value >= localTime
                           : s.OpeningTime.Value <= localTime || s.ClosingTime.Value >= localTime)) // past midnight
            .OrderBy(s => s.StoreName)
            .AsNoTracking()
            .ToListAsync();
    }

    public async Task<IReadOnlyList<Medicine>> GetMedicinesNotStockedAsync(int storeId, string? search, int count,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Medicines.AsNoTracking()
            .Where(m => m.IsActive && !m.Inventories.Any(i => i.StoreId == storeId));
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(m => m.MedicineName.ToLower().Contains(term) ||
                                     (m.Manufacturer != null && m.Manufacturer.ToLower().Contains(term)));
        }

        return await query.OrderBy(m => m.MedicineName).ThenBy(m => m.MG).ThenBy(m => m.MedicineId).Take(count).ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Inventory>> GetInventoryAsync(int storeId, IReadOnlyCollection<int> medicineIds)
    {
        // Tracked: placing an order reads these rows and may later reserve stock on them.
        return await _context.Inventories
            .Include(i => i.Medicine)
            .Where(i => i.StoreId == storeId && medicineIds.Contains(i.MedicineId))
            .ToListAsync();
    }
}

public class MedicineRepository : Repository<Medicine>, IMedicineRepository
{
    public MedicineRepository(OlaVetDbContext context) : base(context) { }

    public async Task<Medicine?> GetWithDetailsAsync(int medicineId)
    {
        return await _context.Medicines
            .Include(m => m.MedicineType)
            .Include(m => m.Inventories)
                .ThenInclude(i => i.Store)
            .FirstOrDefaultAsync(m => m.MedicineId == medicineId);
    }

    public async Task<IEnumerable<Medicine>> SearchAsync(string searchTerm)
    {
        var term = searchTerm.ToLower();
        return await _context.Medicines
            .Include(m => m.MedicineType)
            .Where(m => m.MedicineName.ToLower().Contains(term) ||
                       (m.Manufacturer != null && m.Manufacturer.ToLower().Contains(term)))
            .ToListAsync();
    }

    public async Task<IEnumerable<Medicine>> GetByTypeAsync(int medicineTypeId)
    {
        return await _context.Medicines
            .Where(m => m.MedicineTypeId == medicineTypeId)
            .ToListAsync();
    }

    public async Task<IEnumerable<Medicine>> GetInStockAtStoreAsync(int storeId)
    {
        return await _context.Medicines
            .Where(m => m.Inventories.Any(i => i.StoreId == storeId && i.Quantity > 0))
            .ToListAsync();
    }

    public async Task<IEnumerable<Medicine>> GetPrescriptionMedicinesAsync()
    {
        return await _context.Medicines
            .Where(m => m.RequiresPrescription)
            .ToListAsync();
    }

    public async Task<IEnumerable<Medicine>> GetOtcMedicinesAsync()
    {
        return await _context.Medicines
            .Where(m => !m.RequiresPrescription)
            .ToListAsync();
    }

    public async Task<IEnumerable<MedicineWithStock>> GetLowStockAsync(int threshold = 10)
    {
        return await _context.Medicines
            .Select(m => new MedicineWithStock
            {
                MedicineId = m.MedicineId,
                MedicineName = m.MedicineName,
                MG = m.MG,
                Price = m.Price,
                Manufacturer = m.Manufacturer,
                RequiresPrescription = m.RequiresPrescription,
                TotalStock = m.Inventories.Sum(i => i.Quantity),
                StoreCount = m.Inventories.Count(i => i.Quantity > 0)
            })
            .Where(m => m.TotalStock < threshold)
            .ToListAsync();
    }
}

public class MedicalRecordRepository : Repository<MedicalRecord>, IMedicalRecordRepository
{
    public MedicalRecordRepository(OlaVetDbContext context) : base(context) { }

    public Task<MedicalRecord?> GetWithDetailsAsync(int recordId, CancellationToken cancellationToken = default) =>
        _context.MedicalRecords
            .Include(r => r.Pet)
            .Include(r => r.Vet)
            .Include(r => r.Attachment) // metadata only: the bytes are in another table
            .FirstOrDefaultAsync(r => r.RecordId == recordId, cancellationToken);

    public async Task<IReadOnlyList<MedicalRecord>> GetByPetIdAsync(int petId, CancellationToken cancellationToken = default) =>
        await _context.MedicalRecords
            .AsNoTracking()
            .Include(r => r.Pet)
            .Include(r => r.Vet)
            .Include(r => r.Attachment)
            .Where(r => r.PetId == petId)
            .OrderByDescending(r => r.RecordDate)
            .ThenByDescending(r => r.RecordId)
            .ToListAsync(cancellationToken);
}

public class StoredFileRepository(OlaVetDbContext context) : IStoredFileRepository
{
    public void Add(StoredFile file) => context.StoredFiles.Add(file);

    public void Remove(StoredFile file) => context.StoredFiles.Remove(file);

    public async Task<byte[]?> GetContentAsync(Guid storedFileId, CancellationToken cancellationToken = default) =>
        await context.StoredFileContents
            .AsNoTracking()
            .Where(c => c.StoredFileId == storedFileId)
            .Select(c => c.Data)
            .FirstOrDefaultAsync(cancellationToken);
}

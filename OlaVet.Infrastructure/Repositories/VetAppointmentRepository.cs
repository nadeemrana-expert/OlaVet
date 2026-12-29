
// =============================================
// File: OlaVet.Infrastructure/Repositories/VetAppointmentRepository.cs
// Most complex repository - handles appointments
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;

using OlaVet.Domain.Enums;
namespace OlaVet.Infrastructure.Repositories;

public class VetAppointmentRepository : Repository<VetAppointment>, IVetAppointmentRepository
{
    public VetAppointmentRepository(OlaVetDbContext context) : base(context)
    {
    }

    public async Task<VetAppointment?> GetWithDetailsAsync(int appointmentId)
    {
        return await _dbSet
            .Include(a => a.Pet)
            .Include(a => a.PetOwner)
            .Include(a => a.Vet)
            .Include(a => a.VetPayment)
            .Include(a => a.VetReview)
            .FirstOrDefaultAsync(a => a.VetAppointmentId == appointmentId);
    }

    public async Task<PagedResult<VetAppointment>> GetPagedAsync(VetAppointmentFilter filter, int page, int pageSize,
        bool newestFirst, CancellationToken cancellationToken = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = Filter(filter);
        var total = await query.CountAsync(cancellationToken);
        var ordered = newestFirst
            ? query.OrderByDescending(a => a.AppointmentDateTime).ThenByDescending(a => a.VetAppointmentId)
            : query.OrderBy(a => a.AppointmentDateTime).ThenBy(a => a.VetAppointmentId);
        var items = await WithDetails(ordered)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<VetAppointment>(items, total, page, pageSize);
    }

    public async Task<IReadOnlyList<VetAppointment>> ListAsync(VetAppointmentFilter filter, CancellationToken cancellationToken = default)
    {
        var ordered = Filter(filter).OrderBy(a => a.AppointmentDateTime).ThenBy(a => a.VetAppointmentId);
        return await WithDetails(ordered).ToListAsync(cancellationToken);
    }

    public Task<bool> HasTreatedPetAsync(int vetId, int petId, CancellationToken cancellationToken = default) =>
        _dbSet.AnyAsync(a => a.VetId == vetId && a.PetId == petId, cancellationToken);

    public async Task<IReadOnlyDictionary<int, int>> CountUpcomingByVetAsync(DateTime fromUtc, CancellationToken cancellationToken = default) =>
        await _dbSet
            .Where(a => a.AppointmentDateTime >= fromUtc &&
                        (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed))
            .GroupBy(a => a.VetId)
            .Select(g => new { VetId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.VetId, g => g.Count, cancellationToken);

    private IQueryable<VetAppointment> Filter(VetAppointmentFilter f) => _dbSet.AsNoTracking().Apply(f);

    private static IQueryable<VetAppointment> WithDetails(IQueryable<VetAppointment> query) =>
        query.Include(a => a.Pet).Include(a => a.PetOwner).Include(a => a.Vet).Include(a => a.VetPayment);

    public async Task<IEnumerable<VetAppointment>> GetByVetAndDateAsync(int vetId, DateTime date)
    {
        var startOfDay = date.Date;
        var endOfDay = startOfDay.AddDays(1);

        return await _dbSet
            .Include(a => a.Pet)
            .Include(a => a.PetOwner)
            .Where(a => a.VetId == vetId &&
                       a.AppointmentDateTime >= startOfDay &&
                       a.AppointmentDateTime < endOfDay)
            .OrderBy(a => a.AppointmentDateTime)
            .ToListAsync();
    }

    public async Task<IEnumerable<VetAppointment>> GetByOwnerIdAsync(int ownerId)
    {
        return await _dbSet
            .Include(a => a.Pet)
            .Include(a => a.Vet)
            .Where(a => a.PetOwnerId == ownerId)
            .OrderByDescending(a => a.AppointmentDateTime)
            .ToListAsync();
    }

    public async Task<IEnumerable<VetAppointment>> GetUpcomingAsync(int days = 7)
    {
        var now = DateTime.UtcNow;
        var futureDate = now.AddDays(days);

        return await _dbSet
            .Include(a => a.Pet)
            .Include(a => a.PetOwner)
            .Include(a => a.Vet)
            .Where(a => a.AppointmentDateTime >= now &&
                       a.AppointmentDateTime <= futureDate &&
                       (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed))
            .OrderBy(a => a.AppointmentDateTime)
            .ToListAsync();
    }

    public async Task<IEnumerable<VetAppointment>> GetPetHistoryAsync(int petId)
    {
        return await _dbSet
            .Include(a => a.Vet)
            .Include(a => a.VetReview)
            .Where(a => a.PetId == petId)
            .OrderByDescending(a => a.AppointmentDateTime)
            .ToListAsync();
    }

    public async Task<bool> IsTimeSlotAvailableAsync(int vetId, DateTime dateTime)
    {
        // Check if there's already an appointment at this exact time
        var hasConflict = await _dbSet
            .AnyAsync(a => a.VetId == vetId &&
                          a.AppointmentDateTime == dateTime &&
                          (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed));

        return !hasConflict;
    }

    public async Task<IEnumerable<VetAppointment>> GetRequiringFollowUpAsync()
    {
        var twoWeeksAgo = DateTime.UtcNow.AddDays(-14);

        return await _dbSet
            .Include(a => a.Pet)
            .Include(a => a.PetOwner)
            .Include(a => a.Vet)
            .Where(a => a.CompletedDate != null &&
                       a.CompletedDate < twoWeeksAgo &&
                       a.Notes != null &&
                       a.Notes.ToLower().Contains("follow"))
            .OrderBy(a => a.CompletedDate)
            .ToListAsync();
    }
}


// =============================================
// File: OlaVet.Infrastructure/Repositories/VetRepository.cs
// Specific repository for Vet with custom queries
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;

namespace OlaVet.Infrastructure.Repositories;

public class VetRepository : Repository<Vet>, IVetRepository
{
    public VetRepository(OlaVetDbContext context) : base(context)
    {
    }

    public async Task<Vet?> GetWithDetailsAsync(int vetId)
    {
        return await _dbSet
            .Include(v => v.EducationQualifications)
            .Include(v => v.Services)
            .Include(v => v.Availabilities)
            .FirstOrDefaultAsync(v => v.VetId == vetId);
    }

    public async Task<PagedResult<Vet>> GetPagedAsync(VetFilter filter, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = Listed(filter.BookableOnly).AsNoTracking();
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var term = filter.Search.Trim().ToLower();
            query = query.Where(v => v.VetName.ToLower().Contains(term) ||
                (v.Specialization != null && v.Specialization.ToLower().Contains(term)) ||
                (v.ClinicLocation != null && v.ClinicLocation.ToLower().Contains(term)));
        }

        if (!string.IsNullOrWhiteSpace(filter.Specialization))
        {
            var wanted = filter.Specialization.Trim().ToLower();
            query = query.Where(v => v.Specialization != null && v.Specialization.ToLower() == wanted);
        }

        var total = await query.CountAsync(cancellationToken);
        var ordered = filter.Sort switch
        {
            VetSort.Rating => query
                .OrderByDescending(v => v.VetReviews.Average(r => (double?)r.Rating) ?? 0)
                .ThenByDescending(v => v.VetReviews.Count)
                .ThenBy(v => v.VetName),
            VetSort.Fee => query.OrderBy(v => v.Fee).ThenBy(v => v.VetName),
            VetSort.Experience => query.OrderByDescending(v => v.YearsOfExperience ?? 0).ThenBy(v => v.VetName),
            _ => query.OrderBy(v => v.VetName),
        };
        var items = await ordered
            .ThenBy(v => v.VetId) // breaks ties, so no vet is on two pages and none is on no page
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<Vet>(items, total, page, pageSize);
    }

    public async Task<IReadOnlyList<string>> GetSpecializationsAsync(bool bookableOnly, CancellationToken cancellationToken = default) =>
        await Listed(bookableOnly)
            .Where(v => v.Specialization != null && v.Specialization != "")
            .Select(v => v.Specialization!)
            .Distinct()
            .OrderBy(s => s)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyDictionary<int, VetDiary>> GetDiariesAsync(IReadOnlyCollection<int> vetIds, DateTime fromUtc,
        DateTime toUtc, CancellationToken cancellationToken = default)
    {
        var windows = (await _context.VetAvailabilities.AsNoTracking()
            .Where(a => vetIds.Contains(a.VetId))
            .ToListAsync(cancellationToken)).ToLookup(a => a.VetId);
        var booked = (await _context.VetAppointments
            .Where(a => vetIds.Contains(a.VetId) && a.AppointmentDateTime >= fromUtc && a.AppointmentDateTime < toUtc &&
                        (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed))
            .Select(a => new { a.VetId, a.AppointmentDateTime })
            .ToListAsync(cancellationToken)).ToLookup(a => a.VetId, a => a.AppointmentDateTime);

        return vetIds.Distinct().ToDictionary(id => id, id => new VetDiary(windows[id].ToList(), booked[id].ToHashSet()));
    }

    public async Task<IEnumerable<Vet>> SearchAsync(string searchTerm, bool bookableOnly)
    {
        var lowerSearchTerm = searchTerm.ToLower();

        return await Listed(bookableOnly)
            .Where(v => (v.VetName.ToLower().Contains(lowerSearchTerm) ||
                        (v.Specialization != null &&
                         v.Specialization.ToLower().Contains(lowerSearchTerm))))
            .OrderBy(v => v.VetName)
            .Take(50)
            .ToListAsync();
    }

    public async Task<IEnumerable<Vet>> GetBySpecializationAsync(string specialization, bool bookableOnly)
    {
        return await Listed(bookableOnly)
            .Where(v => v.Specialization != null &&
                       v.Specialization.ToLower() == specialization.ToLower())
            .OrderBy(v => v.Fee)
            .ToListAsync();
    }

    public async Task<IEnumerable<Vet>> GetAvailableVetsAsync(DateTime dateTime)
    {
        var dayOfWeek = dateTime.DayOfWeek;
        var timeOfDay = TimeOnly.FromDateTime(dateTime);

        return await Listed(bookableOnly: true)
            .Include(v => v.Availabilities)
            .Where(v => v.Availabilities.Any(a =>
                           a.DayOfWeek == dayOfWeek &&
                           a.IsAvailable &&
                           a.StartTime <= timeOfDay &&
                           a.EndTime >= timeOfDay))
            .ToListAsync();
    }

    public async Task<IEnumerable<Vet>> GetTopRatedAsync(int count = 10) =>
        await Listed(bookableOnly: true)
            .Where(v => v.VetReviews.Any())
            .OrderByDescending(v => v.VetReviews.Average(r => r.Rating))
            .ThenByDescending(v => v.VetReviews.Count)
            .ThenBy(v => v.VetName)
            .Take(count)
            .AsNoTracking()
            .ToListAsync();

    public async Task<IReadOnlySet<int>> GetTakingBookingsAsync(IReadOnlyCollection<int> vetIds, CancellationToken cancellationToken = default) =>
        (await _dbSet.Where(Vet.TakesBookings).Where(v => vetIds.Contains(v.VetId)).Select(v => v.VetId).ToListAsync(cancellationToken))
            .ToHashSet();

    private IQueryable<Vet> Listed(bool bookableOnly) =>
        bookableOnly ? _dbSet.Where(Vet.TakesBookings) : _dbSet.Where(v => v.IsActive);
}

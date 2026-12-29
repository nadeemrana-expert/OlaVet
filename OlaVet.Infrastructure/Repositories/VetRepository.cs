
// =============================================
// File: OlaVet.Infrastructure/Repositories/VetRepository.cs
// Specific repository for Vet with custom queries
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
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

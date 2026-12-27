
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

    public async Task<IEnumerable<Vet>> SearchAsync(string searchTerm)
    {
        var lowerSearchTerm = searchTerm.ToLower();

        return await _dbSet
            .Where(v => v.IsActive &&
                       (v.VetName.ToLower().Contains(lowerSearchTerm) ||
                        (v.Specialization != null &&
                         v.Specialization.ToLower().Contains(lowerSearchTerm))))
            .OrderBy(v => v.VetName)
            .Take(50)
            .ToListAsync();
    }

    public async Task<IEnumerable<Vet>> GetBySpecializationAsync(string specialization)
    {
        return await _dbSet
            .Where(v => v.IsActive &&
                       v.Specialization != null &&
                       v.Specialization.ToLower() == specialization.ToLower())
            .OrderBy(v => v.Fee)
            .ToListAsync();
    }

    public async Task<IEnumerable<Vet>> GetAvailableVetsAsync(DateTime dateTime)
    {
        var dayOfWeek = dateTime.DayOfWeek;
        var timeOfDay = TimeOnly.FromDateTime(dateTime);

        return await _dbSet
            .Include(v => v.Availabilities)
            .Where(v => v.IsActive &&
                       v.Availabilities.Any(a =>
                           a.DayOfWeek == dayOfWeek &&
                           a.IsAvailable &&
                           a.StartTime <= timeOfDay &&
                           a.EndTime >= timeOfDay))
            .ToListAsync();
    }

    public async Task<IEnumerable<Vet>> GetTopRatedAsync(int count = 10)
    {
        var rankedIds = await _context.VetReviews
            .GroupBy(r => r.VetId)
            .Select(g => new { VetId = g.Key, AvgRating = g.Average(r => r.Rating), Count = g.Count() })
            .OrderByDescending(x => x.AvgRating).ThenByDescending(x => x.Count)
            .Take(count)
            .Select(x => x.VetId)
            .ToListAsync();

        var vets = await _dbSet.Where(v => v.IsActive && rankedIds.Contains(v.VetId)).AsNoTracking().ToListAsync();
        return vets.OrderBy(v => rankedIds.IndexOf(v.VetId)); // SQL "IN" doesn't preserve the ranking
    }
}

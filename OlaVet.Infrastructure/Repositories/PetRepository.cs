
// =============================================
// File: OlaVet.Infrastructure/Repositories/PetRepository.cs
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;

namespace OlaVet.Infrastructure.Repositories;

public class PetRepository : Repository<Pet>, IPetRepository
{
    public PetRepository(OlaVetDbContext context) : base(context)
    {
    }
    
    public async Task<Pet?> GetWithOwnerAsync(int petId)
    {
        return await _dbSet
            .Include(p => p.PetOwner)
            .FirstOrDefaultAsync(p => p.PetId == petId);
    }
    
    public async Task<IReadOnlyDictionary<int, PetContext>> GetContextAsync(IReadOnlyCollection<int> petIds, DateTime nowUtc,
        CancellationToken cancellationToken = default)
    {
        var rows = await _dbSet
            .Where(p => petIds.Contains(p.PetId))
            .Select(p => new
            {
                p.PetId,
                p.PetOwner.OwnerName,
                NextAtVet = p.VetAppointments
                    .Where(a => a.AppointmentDateTime >= nowUtc &&
                                (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed))
                    .Min(a => (DateTime?)a.AppointmentDateTime),
                NextAtLab = p.LabAppointments
                    .Where(a => a.AppointmentDateTime >= nowUtc &&
                                (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed))
                    .Min(a => (DateTime?)a.AppointmentDateTime),
                LastAtVet = p.VetAppointments
                    .Where(a => a.Status == AppointmentStatus.Completed)
                    .Max(a => (DateTime?)a.AppointmentDateTime),
                LastAtLab = p.LabAppointments
                    .Where(a => a.Status == AppointmentStatus.Completed)
                    .Max(a => (DateTime?)a.AppointmentDateTime),
            })
            .ToListAsync(cancellationToken);

        return rows.ToDictionary(r => r.PetId, r => new PetContext(r.OwnerName,
            new[] { r.NextAtVet, r.NextAtLab }.Min(), new[] { r.LastAtVet, r.LastAtLab }.Max()));
    }

    public async Task<IEnumerable<Pet>> GetByOwnerIdAsync(int ownerId, CareScope scope)
    {
        return await _dbSet
            .Where(scope.Pets)
            .Where(p => p.PetOwnerId == ownerId && p.IsActive)
            .OrderBy(p => p.Name)
            .ToListAsync();
    }
    
    public async Task<IEnumerable<Pet>> GetBySpeciesAsync(string species, CareScope scope)
    {
        return await _dbSet
            .Where(scope.Pets)
            .Where(p => p.IsActive && p.Species.ToLower() == species.ToLower())
            .OrderBy(p => p.Name)
            .ToListAsync();
    }
    
    public async Task<IEnumerable<Pet>> GetDueForCheckupAsync(int daysThreshold, CareScope scope)
    {
        var thresholdDate = DateTime.UtcNow.AddDays(-daysThreshold);
        
        return await _dbSet
            .Include(p => p.PetOwner)
            .Where(scope.Pets)
            .Where(p => p.IsActive &&
                       !p.VetAppointments.Any(a => a.AppointmentDateTime > thresholdDate))
            .OrderBy(p => p.PetOwner.OwnerName)
            .ThenBy(p => p.Name)
            .ToListAsync();
    }
}

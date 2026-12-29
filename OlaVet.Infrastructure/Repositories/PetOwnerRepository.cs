// =============================================
// File: OlaVet.Infrastructure/Repositories/PetOwnerRepository.cs
// Specific repository for PetOwner with custom queries
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;

namespace OlaVet.Infrastructure.Repositories;

public class PetOwnerRepository : Repository<PetOwner>, IPetOwnerRepository
{
    public PetOwnerRepository(OlaVetDbContext context) : base(context)
    {
    }

    public async Task<PetOwner?> GetWithPetsAsync(int ownerId)
    {
        return await _dbSet
            .Include(o => o.Pets.Where(p => p.IsActive)) // deleted pets aren't shown
            .FirstOrDefaultAsync(o => o.PetOwnerId == ownerId);
    }

    public async Task<PetOwner?> GetWithPetsAndAppointmentsAsync(int ownerId)
    {
        return await _dbSet
            .Include(o => o.Pets)
            .Include(o => o.VetAppointments)
                .ThenInclude(a => a.Vet)
            .Include(o => o.VetAppointments)
            .FirstOrDefaultAsync(o => o.PetOwnerId == ownerId);
    }

    public async Task<IEnumerable<PetOwner>> SearchAsync(string searchTerm, CareScope scope)
    {
        var lowerSearchTerm = searchTerm.ToLower();

        return await _dbSet
            .Where(scope.Owners)
            .Where(o => o.IsActive &&
                       (o.OwnerName.ToLower().Contains(lowerSearchTerm) ||
                        o.Email.ToLower().Contains(lowerSearchTerm)))
            .OrderBy(o => o.OwnerName)
            .Take(50) // Limit results
            .ToListAsync();
    }

    public async Task<IEnumerable<PetOwner>> GetRegisteredBetweenAsync(
        DateTime startDate,
        DateTime endDate)
    {
        return await _dbSet
            .Where(o => o.RegistrationDate >= startDate &&
                       o.RegistrationDate <= endDate)
            .OrderByDescending(o => o.RegistrationDate)
            .ToListAsync();
    }

    public async Task<IEnumerable<PetOwner>> GetTopByWalletAsync(int count = 10)
    {
        return await _dbSet
            .Where(o => o.IsActive)
            .OrderByDescending(o => o.Wallet)
            .Take(count)
            .ToListAsync();
    }

    public async Task<IEnumerable<PetOwner>> GetLowBalanceOwnersAsync(decimal threshold = 1000)
    {
        return await _dbSet
            .Where(o => o.IsActive && o.Wallet < threshold)
            .OrderBy(o => o.Wallet)
            .ToListAsync();
    }
}

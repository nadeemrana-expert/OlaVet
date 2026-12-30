
// =============================================
// File: OlaVet.Domain/Interfaces/IPetRepository.cs
// Specific repository for Pet entity
// =============================================

using OlaVet.Domain.Entities;

namespace OlaVet.Domain.Interfaces;

/// <summary>What a pet's own row doesn't say: whose it is, when it's next expected and when it was last seen (UTC).</summary>
public sealed record PetContext(string OwnerName, DateTime? NextVisitUtc, DateTime? LastVisitUtc);

public interface IPetRepository : IRepository<Pet>
{
    /// <summary>
    /// Get pet with owner information
    /// </summary>
    Task<Pet?> GetWithOwnerAsync(int petId);

    /// <summary>The <see cref="PetContext"/> of each of these pets, counting visits to vets and labs.</summary>
    Task<IReadOnlyDictionary<int, PetContext>> GetContextAsync(IReadOnlyCollection<int> petIds, DateTime nowUtc,
        CancellationToken cancellationToken = default);
    
    /// <summary>An owner's active pets, limited to those in <paramref name="scope"/>.</summary>
    Task<IEnumerable<Pet>> GetByOwnerIdAsync(int ownerId, CareScope scope);

    /// <summary>Active pets of a species, limited to those in <paramref name="scope"/>.</summary>
    Task<IEnumerable<Pet>> GetBySpeciesAsync(string species, CareScope scope);

    /// <summary>Active pets in <paramref name="scope"/> with no vet appointment in the last <paramref name="daysThreshold"/> days.</summary>
    Task<IEnumerable<Pet>> GetDueForCheckupAsync(int daysThreshold, CareScope scope);
}

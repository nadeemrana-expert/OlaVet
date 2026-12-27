using OlaVet.Domain.Entities;

namespace OlaVet.Domain.Interfaces;

public interface IMedicalRecordRepository : IRepository<MedicalRecord>
{
    /// <summary>The record with its pet, vet and attachment's metadata (not the attachment's bytes).</summary>
    Task<MedicalRecord?> GetWithDetailsAsync(int recordId, CancellationToken cancellationToken = default);

    /// <summary>A pet's records, newest first, with each one's vet and attachment metadata.</summary>
    Task<IReadOnlyList<MedicalRecord>> GetByPetIdAsync(int petId, CancellationToken cancellationToken = default);
}

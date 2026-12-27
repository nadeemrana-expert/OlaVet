// =============================================
// File: OlaVet.Application/Services/Interfaces/IPetService.cs
// =============================================

using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Pet;
using OlaVet.Domain.Common;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>
/// Pet use cases. Every method applies the same visibility rule: a pet owner only ever sees and changes their
/// own pets; staff see all pets their permissions allow.
/// </summary>
public interface IPetService
{
    Task<Result<PagedResult<PetDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default);
    Task<Result<PetDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<PetWithOwnerDto>> GetWithOwnerAsync(int id, CancellationToken ct = default);
    Task<Result<PetMedicalHistoryDto>> GetMedicalHistoryAsync(int id, CancellationToken ct = default);
    Task<Result<IReadOnlyList<PetDto>>> GetByOwnerAsync(int ownerId, CancellationToken ct = default);
    Task<Result<IReadOnlyList<PetDto>>> GetBySpeciesAsync(string species, CancellationToken ct = default);
    Task<Result<IReadOnlyList<PetDto>>> GetDueForCheckupAsync(int daysThreshold, CancellationToken ct = default);
    Task<Result<PetDto>> CreateAsync(CreatePetDto dto, CancellationToken ct = default);
    Task<Result<PetDto>> UpdateAsync(int id, UpdatePetDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);
}

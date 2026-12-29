// =============================================
// File: OlaVet.Application/Services/Interfaces/IPetService.cs
// =============================================

using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Pet;
using OlaVet.Domain.Common;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>
/// Pet use cases. Reads return only the pets the user is connected to (see <c>CareScope</c>): an owner's own, a
/// vet's patients, the pets booked at a technician's lab, all for an admin. Only the owner or an admin changes one.
/// </summary>
public interface IPetService
{
    Task<Result<PagedResult<PetDto>>> GetPagedAsync(int page, int pageSize, string? search = null, string? species = null,
        CancellationToken ct = default);
    Task<Result<PetDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<PetWithOwnerDto>> GetWithOwnerAsync(int id, CancellationToken ct = default);
    Task<Result<IReadOnlyList<PetDto>>> GetByOwnerAsync(int ownerId, CancellationToken ct = default);
    Task<Result<IReadOnlyList<PetDto>>> GetBySpeciesAsync(string species, CancellationToken ct = default);
    Task<Result<IReadOnlyList<PetDto>>> GetDueForCheckupAsync(int daysThreshold, CancellationToken ct = default);
    Task<Result<PetDto>> CreateAsync(CreatePetDto dto, CancellationToken ct = default);
    Task<Result<PetDto>> UpdateAsync(int id, UpdatePetDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);
}

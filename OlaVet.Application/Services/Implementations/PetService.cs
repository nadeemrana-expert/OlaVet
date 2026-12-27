// =============================================
// File: OlaVet.Application/Services/Implementations/PetService.cs
// =============================================

using Microsoft.Extensions.Logging;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Pet;
using OlaVet.Application.Mappings;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class PetService(IUnitOfWork unitOfWork, ICurrentUser currentUser, ILogger<PetService> logger) : IPetService
{
    public async Task<Result<PagedResult<PetDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default)
    {
        // Pet owners get the same paged shape as staff, filtered to their own pets.
        var ownerFilter = currentUser.IsPetOwner() && !currentUser.IsAdmin() ? currentUser.PetOwnerId ?? -1 : (int?)null;
        var paged = await unitOfWork.Pets.GetPagedAsync(page, pageSize,
            predicate: p => p.IsActive && (ownerFilter == null || p.PetOwnerId == ownerFilter),
            orderBy: p => p.Name,
            cancellationToken: ct);

        return new PagedResult<PetDto>(paged.Items.Select(p => p.ToDto()).ToList(), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<PetDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetByIdAsync(id, ct);
        return CheckAccess(pet, id) ?? Result<PetDto>.Success(pet!.ToDto());
    }

    public async Task<Result<PetWithOwnerDto>> GetWithOwnerAsync(int id, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetWithOwnerAsync(id);
        return CheckAccess(pet, id)?.As<PetWithOwnerDto>() ?? Result<PetWithOwnerDto>.Success(pet!.ToWithOwnerDto());
    }

    public async Task<Result<PetMedicalHistoryDto>> GetMedicalHistoryAsync(int id, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetWithMedicalHistoryAsync(id);
        return CheckAccess(pet, id)?.As<PetMedicalHistoryDto>() ?? Result<PetMedicalHistoryDto>.Success(pet!.ToMedicalHistoryDto());
    }

    public async Task<Result<IReadOnlyList<PetDto>>> GetByOwnerAsync(int ownerId, CancellationToken ct = default)
    {
        if (currentUser.IsOtherOwner(ownerId))
        {
            return Result<IReadOnlyList<PetDto>>.Forbidden();
        }

        var pets = await unitOfWork.Pets.GetByOwnerIdAsync(ownerId);
        return ToList(pets);
    }

    public async Task<Result<IReadOnlyList<PetDto>>> GetBySpeciesAsync(string species, CancellationToken ct = default)
    {
        var pets = await unitOfWork.Pets.GetBySpeciesAsync(species);
        return ToList(VisibleToCurrentUser(pets));
    }

    public async Task<Result<IReadOnlyList<PetDto>>> GetDueForCheckupAsync(int daysThreshold, CancellationToken ct = default)
    {
        var pets = await unitOfWork.Pets.GetDueForCheckupAsync(daysThreshold);
        return ToList(VisibleToCurrentUser(pets));
    }

    public async Task<Result<PetDto>> CreateAsync(CreatePetDto dto, CancellationToken ct = default)
    {
        if (currentUser.IsOtherOwner(dto.PetOwnerId))
        {
            return Result<PetDto>.Forbidden("You can only register pets for yourself.");
        }

        var owner = await unitOfWork.PetOwners.GetByIdAsync(dto.PetOwnerId, ct);
        if (owner is not { IsActive: true })
        {
            return Result<PetDto>.Failure($"Pet owner with ID {dto.PetOwnerId} not found", ErrorType.Validation);
        }

        var pet = new Pet { PetOwnerId = dto.PetOwnerId, RegistrationDate = DateTime.UtcNow };
        pet.Apply(new UpdatePetDto
        {
            Name = dto.Name, Species = dto.Species, Breed = dto.Breed, DateOfBirth = dto.DateOfBirth,
            PetWeight = dto.PetWeight, Color = dto.Color, Gender = dto.Gender,
        });

        await unitOfWork.Pets.AddAsync(pet, ct);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Pet {PetId} created for owner {OwnerId}", pet.PetId, pet.PetOwnerId);
        return pet.ToDto();
    }

    public async Task<Result<PetDto>> UpdateAsync(int id, UpdatePetDto dto, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetByIdAsync(id, ct);
        if (CheckAccess(pet, id) is { } denied)
        {
            return denied;
        }

        var found = pet!; // CheckAccess returned null, so the pet exists
        found.Apply(dto);
        await unitOfWork.SaveChangesAsync(ct);
        return found.ToDto();
    }

    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetByIdAsync(id, ct);
        if (CheckAccess(pet, id) is { } denied)
        {
            return Result.Failure(denied.Error!, denied.ErrorType);
        }

        unitOfWork.Pets.SoftDelete(pet!);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Pet {PetId} deleted", id);
        return Result.Success();
    }

    // ------------------------------------------------------------------ helpers

    /// <summary>
    /// Null when the current user may access the pet. Deleted pets count as not found. Another owner's pet is
    /// also reported as not found rather than forbidden, so ids can't be probed to learn which pets exist.
    /// </summary>
    private Result<PetDto>? CheckAccess(Pet? pet, int id) =>
        pet is not { IsActive: true } || currentUser.IsOtherOwner(pet.PetOwnerId)
            ? Result<PetDto>.NotFound($"Pet with ID {id} not found")
            : null;

    private IEnumerable<Pet> VisibleToCurrentUser(IEnumerable<Pet> pets) =>
        currentUser.IsPetOwner() && !currentUser.IsAdmin()
            ? pets.Where(p => p.PetOwnerId == currentUser.PetOwnerId)
            : pets;

    private static Result<IReadOnlyList<PetDto>> ToList(IEnumerable<Pet> pets) =>
        Result<IReadOnlyList<PetDto>>.Success(pets.Select(p => p.ToDto()).ToList());
}

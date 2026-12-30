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
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class PetService(IUnitOfWork unitOfWork, ICurrentUser currentUser, TimeProvider clock, ILogger<PetService> logger) : IPetService
{
    public async Task<Result<PagedResult<PetDto>>> GetPagedAsync(int page, int pageSize, string? search = null,
        string? species = null, CancellationToken ct = default)
    {
        // Everyone gets the same paged shape, filtered to the pets they're connected to (CareScope).
        var predicate = currentUser.ToCareScope().Pets.And(p => p.IsActive);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            var byOwner = !currentUser.IsPetOwner(); // their own name is on every pet they have
            predicate = predicate.And(p => p.Name.ToLower().Contains(term)
                || (p.Breed != null && p.Breed.ToLower().Contains(term))
                || (byOwner && p.PetOwner.OwnerName.ToLower().Contains(term)));
        }

        if (!string.IsNullOrWhiteSpace(species))
        {
            var wanted = species.Trim().ToLower();
            predicate = predicate.And(p => p.Species.ToLower() == wanted);
        }

        var paged = await unitOfWork.Pets.GetPagedAsync(page, pageSize,
            predicate: predicate,
            orderBy: p => p.Name,
            cancellationToken: ct);

        return new PagedResult<PetDto>(await ToDtosAsync(paged.Items, ct), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<PetDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetByIdAsync(id, ct);
        return await CheckReadAccessAsync(pet, id, ct) ?? await ToDtoAsync(pet!, ct);
    }

    public async Task<Result<PetWithOwnerDto>> GetWithOwnerAsync(int id, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetWithOwnerAsync(id);
        return (await CheckReadAccessAsync(pet, id, ct))?.As<PetWithOwnerDto>()
            ?? pet!.ToWithOwnerDto((await ContextAsync([pet!], ct)).GetValueOrDefault(id));
    }

    public async Task<Result<IReadOnlyList<PetDto>>> GetByOwnerAsync(int ownerId, CancellationToken ct = default)
    {
        if (currentUser.IsOtherOwner(ownerId))
        {
            return Result<IReadOnlyList<PetDto>>.Forbidden();
        }

        // A vet or lab technician gets only this owner's pets they're connected to (often fewer than all).
        var pets = await unitOfWork.Pets.GetByOwnerIdAsync(ownerId, currentUser.ToCareScope());
        return Result<IReadOnlyList<PetDto>>.Success(await ToDtosAsync(pets, ct));
    }

    public async Task<Result<IReadOnlyList<PetDto>>> GetBySpeciesAsync(string species, CancellationToken ct = default)
    {
        var pets = await unitOfWork.Pets.GetBySpeciesAsync(species, currentUser.ToCareScope());
        return Result<IReadOnlyList<PetDto>>.Success(await ToDtosAsync(pets, ct));
    }

    public async Task<Result<IReadOnlyList<PetDto>>> GetDueForCheckupAsync(int daysThreshold, CancellationToken ct = default)
    {
        var pets = await unitOfWork.Pets.GetDueForCheckupAsync(daysThreshold, currentUser.ToCareScope());
        return Result<IReadOnlyList<PetDto>>.Success(await ToDtosAsync(pets, ct));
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
        return await ToDtoAsync(pet, ct);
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
        return await ToDtoAsync(found, ct);
    }

    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetByIdAsync(id, ct);
        if (CheckAccess(pet, id) is { } denied)
        {
            return Result.Failure(denied.Error!, denied.ErrorType);
        }

        // Removing the pet would hide its visits with it, and nobody could cancel them for a refund.
        var booked = await CountBookedVisitsAsync(id, ct);
        if (booked > 0)
        {
            return Result.Failure(booked == 1
                ? $"{pet!.Name} still has a visit booked. Cancel it first."
                : $"{pet!.Name} still has {booked} visits booked. Cancel them first.");
        }

        unitOfWork.Pets.SoftDelete(pet!);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Pet {PetId} deleted", id);
        return Result.Success();
    }

    // ------------------------------------------------------------------ helpers

    private async Task<int> CountBookedVisitsAsync(int petId, CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        return await unitOfWork.VetAppointments.CountAsync(a => a.PetId == petId && a.AppointmentDateTime >= now
                && (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed), ct)
            + await unitOfWork.LabAppointments.CountAsync(a => a.PetId == petId && a.AppointmentDateTime >= now
                && (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed), ct);
    }

    /// <summary>
    /// Null when the current user may change the pet: its owner, or an admin (the permission check keeps everyone
    /// else out). Deleted pets count as not found. Another owner's pet is also reported as not found rather than
    /// forbidden, so ids can't be probed to learn which pets exist.
    /// </summary>
    private Result<PetDto>? CheckAccess(Pet? pet, int id) =>
        pet is not { IsActive: true } || currentUser.IsOtherOwner(pet.PetOwnerId)
            ? Result<PetDto>.NotFound($"Pet with ID {id} not found")
            : null;

    /// <summary>
    /// Null when the current user may see the pet: it is in their <see cref="CareScope"/>. Pets outside it are
    /// reported as not found, like another owner's.
    /// </summary>
    private async Task<Result<PetDto>?> CheckReadAccessAsync(Pet? pet, int id, CancellationToken ct)
    {
        if (CheckAccess(pet, id) is { } denied)
        {
            return denied;
        }

        var scope = currentUser.ToCareScope();
        var visible = scope.All || await unitOfWork.Pets.AnyAsync(scope.Pets.And(p => p.PetId == id), ct);
        return visible ? null : Result<PetDto>.NotFound($"Pet with ID {id} not found");
    }

    private async Task<PetDto> ToDtoAsync(Pet pet, CancellationToken ct) => (await ToDtosAsync([pet], ct))[0];

    private async Task<IReadOnlyList<PetDto>> ToDtosAsync(IEnumerable<Pet> pets, CancellationToken ct)
    {
        var list = pets.ToList();
        var context = await ContextAsync(list, ct);
        return list.Select(p => p.ToDto(context.GetValueOrDefault(p.PetId))).ToList();
    }

    private async Task<IReadOnlyDictionary<int, PetContext>> ContextAsync(IReadOnlyCollection<Pet> pets, CancellationToken ct)
    {
        var context = await unitOfWork.Pets.GetContextAsync(pets.Select(p => p.PetId).ToList(), clock.GetUtcNow().UtcDateTime, ct);

        // A lab knows the pets booked with it, not where else they go.
        return currentUser.IsInRole(RoleNames.LabTechnician)
            ? context.ToDictionary(c => c.Key, c => c.Value with { NextVisitUtc = null, LastVisitUtc = null })
            : context;
    }
}

// =============================================
// File: OlaVet.Application/Mappings/PetMappings.cs
// Entity -> DTO mapping for pets, written by hand: explicit, and checked by the compiler.
// =============================================

using OlaVet.Application.DTOs.Pet;
using OlaVet.Domain.Entities;

namespace OlaVet.Application.Mappings;

public static class PetMappings
{
    public static PetDto ToDto(this Pet pet) => new()
    {
        PetId = pet.PetId,
        PetOwnerId = pet.PetOwnerId,
        Name = pet.Name,
        Species = pet.Species,
        Breed = pet.Breed,
        DateOfBirth = pet.DateOfBirth,
        Age = pet.Age,
        PetWeight = pet.PetWeight,
        Color = pet.Color,
        Gender = pet.Gender,
        IsActive = pet.IsActive,
        CreatedDate = pet.CreatedDate,
    };

    public static PetWithOwnerDto ToWithOwnerDto(this Pet pet) => new()
    {
        PetId = pet.PetId,
        PetOwnerId = pet.PetOwnerId,
        Name = pet.Name,
        Species = pet.Species,
        Breed = pet.Breed,
        DateOfBirth = pet.DateOfBirth,
        Age = pet.Age,
        PetWeight = pet.PetWeight,
        Color = pet.Color,
        Gender = pet.Gender,
        IsActive = pet.IsActive,
        CreatedDate = pet.CreatedDate,
        Owner = pet.PetOwner is null ? null : new PetOwnerContactDto
        {
            PetOwnerId = pet.PetOwner.PetOwnerId,
            OwnerName = pet.PetOwner.OwnerName,
            Email = pet.PetOwner.Email,
            ContactNumber = pet.PetOwner.ContactNumber,
        },
    };

    public static PetMedicalHistoryDto ToMedicalHistoryDto(this Pet pet) => new()
    {
        PetId = pet.PetId,
        Name = pet.Name,
        Species = pet.Species,
        Breed = pet.Breed,
        MedicalRecords = pet.MedicalRecords
            .OrderByDescending(r => r.RecordDate)
            .Select(r => new MedicalRecordEntryDto
            {
                RecordId = r.RecordId,
                RecordDate = r.RecordDate,
                RecordType = r.RecordType.ToString(),
                Diagnosis = r.Diagnosis,
                TreatmentDescription = r.TreatmentDescription,
                VetName = r.Vet?.VetName,
            })
            .ToList(),
    };

    public static void Apply(this Pet pet, UpdatePetDto dto)
    {
        pet.Name = dto.Name.Trim();
        pet.Species = dto.Species.Trim();
        pet.Breed = dto.Breed;
        pet.DateOfBirth = dto.DateOfBirth;
        pet.PetWeight = dto.PetWeight;
        pet.Color = dto.Color;
        pet.Gender = dto.Gender;
    }
}

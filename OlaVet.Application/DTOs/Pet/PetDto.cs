// =============================================
// File: OlaVet.Application/DTOs/Pet/PetDto.cs
// Request and response shapes for pets. Property names are the JSON contract the frontend uses
// (camelCase on the wire), so rename with care.
// =============================================

namespace OlaVet.Application.DTOs.Pet;

/// <summary>A pet, as returned by list, get, create and update.</summary>
public record PetDto
{
    public int PetId { get; init; }
    public int PetOwnerId { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Species { get; init; } = string.Empty;
    public string? Breed { get; init; }
    public DateOnly? DateOfBirth { get; init; }

    /// <summary>Derived from <see cref="DateOfBirth"/>.</summary>
    public int? Age { get; init; }

    public decimal? PetWeight { get; init; }
    public string? Color { get; init; }
    public string? Gender { get; init; }
    public bool IsActive { get; init; }
    public DateTime CreatedDate { get; init; }
}

/// <summary>The owner fields shown alongside a pet.</summary>
public record PetOwnerContactDto
{
    public int PetOwnerId { get; init; }
    public string OwnerName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string ContactNumber { get; init; } = string.Empty;
}

/// <summary>GET /pets/{id}/with-owner</summary>
public record PetWithOwnerDto : PetDto
{
    public PetOwnerContactDto? Owner { get; init; }
}

/// <summary>GET /pets/{id}/medical-history</summary>
public record PetMedicalHistoryDto
{
    public int PetId { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Species { get; init; } = string.Empty;
    public string? Breed { get; init; }
    public IReadOnlyList<MedicalRecordEntryDto> MedicalRecords { get; init; } = [];
}

public record MedicalRecordEntryDto
{
    public int RecordId { get; init; }
    public DateTime RecordDate { get; init; }
    public string RecordType { get; init; } = string.Empty;
    public string? Diagnosis { get; init; }
    public string? TreatmentDescription { get; init; }
    public string? VetName { get; init; }
}

/// <summary>POST /pets</summary>
public record CreatePetDto
{
    public int PetOwnerId { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Species { get; init; } = string.Empty;
    public string? Breed { get; init; }
    public DateOnly? DateOfBirth { get; init; }
    public decimal? PetWeight { get; init; }
    public string? Color { get; init; }
    public string? Gender { get; init; }
}

/// <summary>PUT /pets/{id}: replaces the pet's details (send every field; omitted optional fields are cleared).</summary>
public record UpdatePetDto
{
    public string Name { get; init; } = string.Empty;
    public string Species { get; init; } = string.Empty;
    public string? Breed { get; init; }
    public DateOnly? DateOfBirth { get; init; }
    public decimal? PetWeight { get; init; }
    public string? Color { get; init; }
    public string? Gender { get; init; }
}

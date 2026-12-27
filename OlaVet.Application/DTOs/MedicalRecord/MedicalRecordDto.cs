using OlaVet.Application.DTOs.Files;
using OlaVet.Domain.Enums;

namespace OlaVet.Application.DTOs.MedicalRecord;

public record MedicalRecordDto
{
    public int RecordId { get; init; }
    public int PetId { get; init; }
    public string PetName { get; init; } = string.Empty;
    public string RecordType { get; init; } = string.Empty;
    public DateTime RecordDate { get; init; }
    public string? Diagnosis { get; init; }
    public string? TreatmentDescription { get; init; }

    /// <summary>The vet who wrote it; null when the owner wrote it.</summary>
    public int? VetId { get; init; }
    public string? VetName { get; init; }

    public DateTime? UpdatedAt { get; init; }
    public StoredFileDto? Attachment { get; init; }

    /// <summary>Whether the caller may edit the record and its attachment, so a client needn't repeat the rule.</summary>
    public bool CanEdit { get; init; }
}

/// <summary>POST /medical-records. Who wrote it comes from the caller, not the body.</summary>
public record CreateMedicalRecordDto
{
    public int PetId { get; init; }
    public MedicalRecordType RecordType { get; init; }

    /// <summary>When it happened; defaults to now. It can't be in the future.</summary>
    public DateTime? RecordDate { get; init; }

    public string? Diagnosis { get; init; }
    public string? TreatmentDescription { get; init; }
}

/// <summary>PUT /medical-records/{id}: replaces the record's details (its attachment is managed separately).</summary>
public record UpdateMedicalRecordDto
{
    public MedicalRecordType RecordType { get; init; }
    public DateTime RecordDate { get; init; }
    public string? Diagnosis { get; init; }
    public string? TreatmentDescription { get; init; }
}

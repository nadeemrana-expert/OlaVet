using OlaVet.Application.DTOs.Files;
using OlaVet.Application.DTOs.MedicalRecord;
using OlaVet.Domain.Entities;

namespace OlaVet.Application.Mappings;

public static class MedicalRecordMappings
{
    public static MedicalRecordDto ToDto(this MedicalRecord r, bool canEdit) => new()
    {
        RecordId = r.RecordId,
        PetId = r.PetId,
        PetName = r.Pet?.Name ?? string.Empty,
        RecordType = r.RecordType.ToString(),
        RecordDate = r.RecordDate,
        Diagnosis = r.Diagnosis,
        TreatmentDescription = r.TreatmentDescription,
        VetId = r.VetId,
        VetName = r.Vet?.VetName,
        UpdatedAt = r.UpdatedAt,
        Attachment = r.Attachment?.ToDto(),
        CanEdit = canEdit,
    };

    public static StoredFileDto ToDto(this StoredFile f) => new()
    {
        FileName = f.FileName,
        ContentType = f.ContentType,
        SizeBytes = f.SizeBytes,
        UploadedAt = f.UploadedAt,
    };
}

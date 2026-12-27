using OlaVet.Application.Common;
using OlaVet.Application.DTOs.MedicalRecord;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>
/// A pet's medical history. Its owner, an admin, and vets who have seen the pet may read it; anyone else is told
/// it doesn't exist. Vets write records about their patients and owners may keep their own; each may edit only
/// what they wrote. Owners may delete their own records; a vet's record can be corrected but not deleted.
/// </summary>
public interface IMedicalRecordService
{
    Task<Result<IReadOnlyList<MedicalRecordDto>>> GetByPetAsync(int petId, CancellationToken ct = default);
    Task<Result<MedicalRecordDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<MedicalRecordDto>> CreateAsync(CreateMedicalRecordDto dto, CancellationToken ct = default);
    Task<Result<MedicalRecordDto>> UpdateAsync(int id, UpdateMedicalRecordDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);

    /// <summary>Attaches a file to the record, replacing (and deleting) any earlier one.</summary>
    Task<Result<MedicalRecordDto>> SetAttachmentAsync(int id, FileUpload upload, CancellationToken ct = default);

    Task<Result<FileDownload>> GetAttachmentAsync(int id, CancellationToken ct = default);
    Task<Result> RemoveAttachmentAsync(int id, CancellationToken ct = default);
}

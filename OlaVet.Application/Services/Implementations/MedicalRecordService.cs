using Microsoft.Extensions.Logging;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.MedicalRecord;
using OlaVet.Application.Mappings;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class MedicalRecordService(
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser,
    IFileIntake fileIntake,
    TimeProvider clock,
    ILogger<MedicalRecordService> logger) : IMedicalRecordService
{
    public async Task<Result<IReadOnlyList<MedicalRecordDto>>> GetByPetAsync(int petId, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetByIdAsync(petId, ct);
        if (!await CanReadAsync(pet, ct))
        {
            return Result<IReadOnlyList<MedicalRecordDto>>.NotFound($"Pet with ID {petId} not found");
        }

        var records = await unitOfWork.MedicalRecords.GetByPetIdAsync(petId, ct);
        return records.Select(r => r.ToDto(CanEdit(r))).ToList();
    }

    public async Task<Result<MedicalRecordDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var record = await FindReadableAsync(id, ct);
        return record is null ? NotFound(id) : record.ToDto(CanEdit(record));
    }

    public async Task<Result<MedicalRecordDto>> CreateAsync(CreateMedicalRecordDto dto, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetByIdAsync(dto.PetId, ct);
        if (!await CanReadAsync(pet, ct))
        {
            return Result<MedicalRecordDto>.NotFound($"Pet with ID {dto.PetId} not found");
        }

        var now = clock.GetUtcNow().UtcDateTime;
        var recordDate = dto.RecordDate is { } date ? AsUtc(date) : now;
        if (recordDate > now)
        {
            return Result<MedicalRecordDto>.Failure("A record can't be dated in the future.", ErrorType.Validation);
        }

        var record = new MedicalRecord
        {
            Pet = pet!,
            PetOwnerId = pet!.PetOwnerId,
            // A vet signs their own records. An owner's (or admin's) record has no vet.
            VetId = IsVet ? currentUser.VetId : null,
            RecordType = dto.RecordType,
            RecordDate = recordDate,
            Diagnosis = Clean(dto.Diagnosis),
            TreatmentDescription = Clean(dto.TreatmentDescription),
        };

        await unitOfWork.MedicalRecords.AddAsync(record, ct);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Medical record {RecordId} written for pet {PetId} by user {UserId}", record.RecordId, pet.PetId, currentUser.UserId);

        // Reload for the vet's name.
        var saved = await unitOfWork.MedicalRecords.GetWithDetailsAsync(record.RecordId, ct) ?? record;
        return saved.ToDto(CanEdit(saved));
    }

    public async Task<Result<MedicalRecordDto>> UpdateAsync(int id, UpdateMedicalRecordDto dto, CancellationToken ct = default)
    {
        var (record, denied) = await FindEditableAsync(id, ct);
        if (denied is not null)
        {
            return denied.As<MedicalRecordDto>();
        }

        var now = clock.GetUtcNow().UtcDateTime;
        var recordDate = AsUtc(dto.RecordDate);
        if (recordDate > now)
        {
            return Result<MedicalRecordDto>.Failure("A record can't be dated in the future.", ErrorType.Validation);
        }

        record!.RecordType = dto.RecordType;
        record.RecordDate = recordDate;
        record.Diagnosis = Clean(dto.Diagnosis);
        record.TreatmentDescription = Clean(dto.TreatmentDescription);
        record.UpdatedAt = now;
        await unitOfWork.SaveChangesAsync(ct);
        return record.ToDto(canEdit: true);
    }

    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var record = await FindReadableAsync(id, ct);
        if (record is null)
        {
            return Result.NotFound($"Medical record with ID {id} not found");
        }

        if (!currentUser.IsAdmin() && !(IsOwnerOf(record) && record.VetId is null))
        {
            return Result.Forbidden("Only the owner who wrote a record (or an admin) can delete it; a vet's record can be corrected instead.");
        }

        if (record.Attachment is { } file)
        {
            unitOfWork.Files.Remove(file);
        }

        unitOfWork.MedicalRecords.Remove(record);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Medical record {RecordId} deleted by user {UserId}", id, currentUser.UserId);
        return Result.Success();
    }

    public async Task<Result<MedicalRecordDto>> SetAttachmentAsync(int id, FileUpload upload, CancellationToken ct = default)
    {
        var (record, denied) = await FindEditableAsync(id, ct);
        if (denied is not null)
        {
            return denied.As<MedicalRecordDto>();
        }

        var accepted = await fileIntake.AcceptAsync(upload, ct);
        if (!accepted.IsSuccess)
        {
            return accepted.As<MedicalRecordDto>();
        }

        // The new file, the record's change and the old file's removal are saved together.
        if (record!.Attachment is { } previous)
        {
            unitOfWork.Files.Remove(previous);
        }

        unitOfWork.Files.Add(accepted.Data!);
        record.Attachment = accepted.Data;
        record.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("File {FileId} ({Bytes} bytes) attached to medical record {RecordId} by user {UserId}",
            accepted.Data!.StoredFileId, accepted.Data.SizeBytes, id, currentUser.UserId);
        return record.ToDto(canEdit: true);
    }

    public async Task<Result<FileDownload>> GetAttachmentAsync(int id, CancellationToken ct = default)
    {
        var record = await FindReadableAsync(id, ct);
        if (record is null)
        {
            return Result<FileDownload>.NotFound($"Medical record with ID {id} not found");
        }

        return await unitOfWork.Files.DownloadAsync(record.Attachment, $"Medical record {id} has no attachment", ct);
    }

    public async Task<Result> RemoveAttachmentAsync(int id, CancellationToken ct = default)
    {
        var (record, denied) = await FindEditableAsync(id, ct);
        if (denied is not null)
        {
            return Result.Failure(denied.Error!, denied.ErrorType);
        }

        if (record!.Attachment is not { } file)
        {
            return Result.NotFound($"Medical record {id} has no attachment");
        }

        record.Attachment = null;
        unitOfWork.Files.Remove(file);
        record.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await unitOfWork.SaveChangesAsync(ct);
        return Result.Success();
    }

    // ------------------------------------------------------------------ helpers

    private bool IsVet => currentUser.IsInRole(RoleNames.Vet) && currentUser.VetId is not null;

    private bool IsOwnerOf(MedicalRecord record) =>
        currentUser.IsPetOwner() && currentUser.PetOwnerId is { } ownerId && record.Pet.PetOwnerId == ownerId;

    /// <summary>
    /// Whether the caller may see the pet's records: an admin, its owner, or a vet who has had an appointment with
    /// it. Lab and store staff never can. A missing or deleted pet can't be read either.
    /// </summary>
    private async Task<bool> CanReadAsync(Pet? pet, CancellationToken ct)
    {
        if (pet is not { IsActive: true })
        {
            return false;
        }

        if (currentUser.IsAdmin())
        {
            return true;
        }

        if (currentUser.IsPetOwner())
        {
            return currentUser.PetOwnerId == pet.PetOwnerId;
        }

        return IsVet && await unitOfWork.VetAppointments.HasTreatedPetAsync(currentUser.VetId!.Value, pet.PetId, ct);
    }

    /// <summary>Whoever wrote the record (the vet, or the owner for a record with no vet) or an admin.</summary>
    private bool CanEdit(MedicalRecord record) =>
        currentUser.IsAdmin() ||
        (IsVet && record.VetId == currentUser.VetId) ||
        (record.VetId is null && IsOwnerOf(record));

    private async Task<MedicalRecord?> FindReadableAsync(int id, CancellationToken ct)
    {
        var record = await unitOfWork.MedicalRecords.GetWithDetailsAsync(id, ct);
        return record is not null && await CanReadAsync(record.Pet, ct) ? record : null;
    }

    /// <summary>The record if the caller may edit it; otherwise NotFound (can't see it) or Forbidden (can see, can't edit).</summary>
    private async Task<(MedicalRecord? Record, Result<MedicalRecordDto>? Denied)> FindEditableAsync(int id, CancellationToken ct)
    {
        var record = await FindReadableAsync(id, ct);
        if (record is null)
        {
            return (null, NotFound(id));
        }

        return CanEdit(record)
            ? (record, null)
            : (null, Result<MedicalRecordDto>.Forbidden("Only whoever wrote this record (or an admin) can change it."));
    }

    private static Result<MedicalRecordDto> NotFound(int id) => Result<MedicalRecordDto>.NotFound($"Medical record with ID {id} not found");

    /// <summary>A time without an offset is taken as UTC, as everywhere else in the API.</summary>
    private static DateTime AsUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc),
    };

    private static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}

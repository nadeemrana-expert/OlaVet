// =============================================
// File: OlaVet.API/Controllers/MedicalRecordsController.cs
// HTTP endpoints for pets' medical records and their attachments. Who may see or change a record is decided in
// IMedicalRecordService.
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OlaVet.API.Configuration;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.MedicalRecord;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;

namespace OlaVet.API.Controllers;

[ApiController]
[Route("api/medical-records")]
[Authorize]
public class MedicalRecordsController(IMedicalRecordService records) : ControllerBase
{
    /// <summary>A pet's records, newest first: for its owner, an admin, or a vet who has seen the pet.</summary>
    [HttpGet("pet/{petId:int}")]
    [HasPermission(Permissions.RecordsRead)]
    [ProducesResponseType<IReadOnlyList<MedicalRecordDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetByPet(int petId, CancellationToken ct) =>
        this.ToActionResult(await records.GetByPetAsync(petId, ct));

    [HttpGet("{id:int}")]
    [HasPermission(Permissions.RecordsRead)]
    [ProducesResponseType<MedicalRecordDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(int id, CancellationToken ct) =>
        this.ToActionResult(await records.GetByIdAsync(id, ct));

    /// <summary>A vet writes about a patient they've seen; an owner about their own pet.</summary>
    [HttpPost]
    [HasPermission(Permissions.RecordsCreate)]
    [ProducesResponseType<MedicalRecordDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Create(CreateMedicalRecordDto dto, CancellationToken ct) =>
        this.ToActionResult(await records.CreateAsync(dto, ct),
            record => CreatedAtAction(nameof(GetById), new { id = record.RecordId }, record));

    /// <summary>Replaces the record's details; only whoever wrote it, or an admin.</summary>
    [HttpPut("{id:int}")]
    [HasPermission(Permissions.RecordsUpdate)]
    [ProducesResponseType<MedicalRecordDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, UpdateMedicalRecordDto dto, CancellationToken ct) =>
        this.ToActionResult(await records.UpdateAsync(id, dto, ct));

    /// <summary>An owner deletes a record they wrote; an admin any record. Deletes its attachment too.</summary>
    [HttpDelete("{id:int}")]
    [HasPermission(Permissions.RecordsDelete)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct) =>
        this.ToActionResult(await records.DeleteAsync(id, ct));

    // ---------------------------------------------------------------- Attachment (one PDF or image per record)

    /// <summary>Uploads the record's attachment as multipart/form-data field "file", replacing any earlier one.</summary>
    [HttpPut("{id:int}/attachment")]
    [HasPermission(Permissions.RecordsUpdate)]
    [EnableRateLimiting(RateLimitPolicies.FileUpload)]
    [RequestSizeLimit(UploadLimits.MaxRequestBytes)]
    [Consumes("multipart/form-data")]
    [ProducesResponseType<MedicalRecordDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> PutAttachment(int id, IFormFile file, CancellationToken ct)
    {
        await using var content = file.OpenReadStream();
        return this.ToActionResult(await records.SetAttachmentAsync(id, file.ToUpload(content), ct));
    }

    [HttpGet("{id:int}/attachment")]
    [HasPermission(Permissions.RecordsRead)]
    [ProducesResponseType(typeof(FileResult), StatusCodes.Status200OK, "application/pdf", "image/png", "image/jpeg", "image/webp")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetAttachment(int id, CancellationToken ct) =>
        this.ToFileResult(await records.GetAttachmentAsync(id, ct));

    [HttpDelete("{id:int}/attachment")]
    [HasPermission(Permissions.RecordsUpdate)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteAttachment(int id, CancellationToken ct) =>
        this.ToActionResult(await records.RemoveAttachmentAsync(id, ct));
}

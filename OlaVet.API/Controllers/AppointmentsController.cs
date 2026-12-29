// =============================================
// File: OlaVet.API/Controllers/AppointmentsController.cs
// Vet and lab appointments. Who sees which appointments, and booking rules, live in the services.
// Dates without a time (?date=2026-01-05) are the clinic's local dates; instants are ISO-8601 with an offset.
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.RateLimiting;
using OlaVet.API.Configuration;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.Appointment;
using OlaVet.Application.DTOs.Lab;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Enums;

namespace OlaVet.API.Controllers;

[ApiController]
[Route("api/appointments")]
[Authorize]
public class AppointmentsController(
    IVetAppointmentService vetAppointments, ILabAppointmentService labAppointments, IReviewService reviews) : ControllerBase
{
    // =============================================
    // VET APPOINTMENTS
    // =============================================

    /// <summary>
    /// Your appointments (pet owner or vet) or all of them (admin), newest first. <c>vetId</c> narrows to one vet;
    /// <c>upcoming</c> to pending and confirmed ones from now on, soonest first.
    /// </summary>
    [HttpGet("vet")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType<PagedResult<VetAppointmentDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetVetAppointments([FromQuery] int page = 1, [FromQuery] int pageSize = 10,
        [FromQuery] int? vetId = null, [FromQuery] bool upcoming = false, CancellationToken ct = default) =>
        this.ToActionResult(await vetAppointments.GetPagedAsync(page, Math.Clamp(pageSize, 1, 100), vetId, upcoming, ct));

    [HttpGet("vet/{id:int}")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType<VetAppointmentDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetVetAppointment(int id, CancellationToken ct) =>
        this.ToActionResult(await vetAppointments.GetByIdAsync(id, ct));

    [HttpGet("vet/owner/{ownerId:int}")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType<IReadOnlyList<VetAppointmentDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetByOwner(int ownerId, CancellationToken ct) =>
        this.ToActionResult(await vetAppointments.GetByOwnerAsync(ownerId, ct));

    /// <summary>A vet's appointments on a local date. The vet themselves or an admin.</summary>
    [HttpGet("vet/schedule")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType<IReadOnlyList<VetAppointmentDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetVetSchedule([FromQuery, BindRequired] int vetId, [FromQuery, BindRequired] DateOnly date, CancellationToken ct) =>
        this.ToActionResult(await vetAppointments.GetScheduleAsync(vetId, date, ct));

    /// <summary>Pending and confirmed appointments in the next few days (1-90), soonest first.</summary>
    [HttpGet("vet/upcoming")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType<IReadOnlyList<VetAppointmentDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUpcoming([FromQuery] int days = 7, CancellationToken ct = default) =>
        this.ToActionResult(await vetAppointments.GetUpcomingAsync(days, ct));

    [HttpGet("vet/pet/{petId:int}/history")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType<IReadOnlyList<VetAppointmentDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetPetHistory(int petId, CancellationToken ct) =>
        this.ToActionResult(await vetAppointments.GetPetHistoryAsync(petId, ct));

    /// <summary>The vet's slots on a local date, each marked free or taken.</summary>
    [HttpGet("vet/available-slots")]
    [HasPermission(Permissions.AppointmentsRead, Permissions.AppointmentsCreate)]
    [ProducesResponseType<IReadOnlyList<TimeSlotDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetAvailableSlots([FromQuery, BindRequired] int vetId, [FromQuery, BindRequired] DateOnly date, CancellationToken ct) =>
        this.ToActionResult(await vetAppointments.GetAvailableSlotsAsync(vetId, date, ct));

    [HttpPost("vet")]
    [HasPermission(Permissions.AppointmentsCreate)]
    [ProducesResponseType<VetAppointmentDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateVetAppointment(CreateVetAppointmentDto dto, CancellationToken ct) =>
        this.ToActionResult(await vetAppointments.CreateAsync(dto, ct),
            a => CreatedAtAction(nameof(GetVetAppointment), new { id = a.VetAppointmentId }, a));

    /// <summary>
    /// Confirm, reject, complete or mark a no-show (the vet or an admin), or cancel (also the owner, before it
    /// starts). Rejecting or cancelling refunds the fee to the owner's wallet.
    /// </summary>
    [HttpPatch("vet/{id:int}/status")]
    [HasPermission(Permissions.AppointmentsUpdate, Permissions.AppointmentsCancel)]
    [ProducesResponseType<VetAppointmentDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ChangeVetAppointmentStatus(int id, UpdateAppointmentStatusDto dto, CancellationToken ct) =>
        this.ToActionResult(await vetAppointments.ChangeStatusAsync(id, dto, ct));

    // ---------------------------------------------------------------- Vet appointment review (the owner, once it's completed)

    [HttpPost("vet/{id:int}/review")]
    [HasPermission(Permissions.ReviewsCreate)]
    [ProducesResponseType<ReviewDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateVetAppointmentReview(int id, SaveReviewDto dto, CancellationToken ct) =>
        this.ToActionResult(await reviews.CreateAsync(ReviewTarget.Vet, id, dto, ct), r => StatusCode(StatusCodes.Status201Created, r));

    [HttpPut("vet/{id:int}/review")]
    [HasPermission(Permissions.ReviewsUpdate)]
    [ProducesResponseType<ReviewDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateVetAppointmentReview(int id, SaveReviewDto dto, CancellationToken ct) =>
        this.ToActionResult(await reviews.UpdateAsync(ReviewTarget.Vet, id, dto, ct));

    /// <summary>The owner, or an admin moderating.</summary>
    [HttpDelete("vet/{id:int}/review")]
    [HasPermission(Permissions.ReviewsUpdate, Permissions.ReviewsDelete)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteVetAppointmentReview(int id, CancellationToken ct) =>
        this.ToActionResult(await reviews.DeleteAsync(ReviewTarget.Vet, id, ct));

    // =============================================
    // LAB APPOINTMENTS
    // =============================================

    /// <summary>Your appointments (pet owner), your lab's (lab technician), your patients' (vet) or all (admin), newest first.</summary>
    [HttpGet("lab")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType<PagedResult<LabAppointmentSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLabAppointments([FromQuery] int page = 1, [FromQuery] int pageSize = 10, CancellationToken ct = default) =>
        this.ToActionResult(await labAppointments.GetPagedAsync(page, Math.Clamp(pageSize, 1, 100), ct));

    [HttpGet("lab/{id:int}")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType<LabAppointmentDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetLabAppointment(int id, CancellationToken ct) =>
        this.ToActionResult(await labAppointments.GetByIdAsync(id, ct));

    [HttpGet("lab/owner/{ownerId:int}")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType<IReadOnlyList<LabAppointmentSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLabByOwner(int ownerId, CancellationToken ct) =>
        this.ToActionResult(await labAppointments.GetByOwnerAsync(ownerId, ct));

    [HttpGet("lab/upcoming")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType<IReadOnlyList<LabAppointmentSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLabUpcoming([FromQuery] int days = 7, CancellationToken ct = default) =>
        this.ToActionResult(await labAppointments.GetUpcomingAsync(days, ct));

    [HttpPost("lab")]
    [HasPermission(Permissions.AppointmentsCreate)]
    [ProducesResponseType<LabAppointmentDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> CreateLabAppointment(CreateLabAppointmentDto dto, CancellationToken ct) =>
        this.ToActionResult(await labAppointments.CreateAsync(dto, ct),
            a => CreatedAtAction(nameof(GetLabAppointment), new { id = a.LabAppointmentId }, a));

    /// <summary>As for vet appointments, with the lab's technicians in the vet's place.</summary>
    [HttpPatch("lab/{id:int}/status")]
    [HasPermission(Permissions.AppointmentsUpdate, Permissions.AppointmentsCancel)]
    [ProducesResponseType<LabAppointmentDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ChangeLabAppointmentStatus(int id, UpdateAppointmentStatusDto dto, CancellationToken ct) =>
        this.ToActionResult(await labAppointments.ChangeStatusAsync(id, dto, ct));

    /// <summary>The lab records one test's result (its technicians, or an admin), once the appointment is confirmed.</summary>
    [HttpPut("lab/{id:int}/tests/{testId:int}/result")]
    [HasPermission(Permissions.AppointmentsUpdate)]
    [ProducesResponseType<LabAppointmentDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RecordLabResult(int id, int testId, RecordLabResultDto dto, CancellationToken ct) =>
        this.ToActionResult(await labAppointments.RecordResultAsync(id, testId, dto, ct));

    /// <summary>The lab uploads one test's report (PDF or image) as multipart/form-data field "file", replacing any earlier one.</summary>
    [HttpPut("lab/{id:int}/tests/{testId:int}/result-file")]
    [HasPermission(Permissions.AppointmentsUpdate)]
    [EnableRateLimiting(RateLimitPolicies.FileUpload)]
    [RequestSizeLimit(UploadLimits.MaxRequestBytes)]
    [Consumes("multipart/form-data")]
    [ProducesResponseType<LabAppointmentDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> PutLabResultFile(int id, int testId, IFormFile file, CancellationToken ct)
    {
        await using var content = file.OpenReadStream();
        return this.ToActionResult(await labAppointments.SetResultFileAsync(id, testId, file.ToUpload(content), ct));
    }

    /// <summary>Downloads a test's report: for anyone who can see the appointment.</summary>
    [HttpGet("lab/{id:int}/tests/{testId:int}/result-file")]
    [HasPermission(Permissions.AppointmentsRead)]
    [ProducesResponseType(typeof(FileResult), StatusCodes.Status200OK, "application/pdf", "image/png", "image/jpeg", "image/webp")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetLabResultFile(int id, int testId, CancellationToken ct) =>
        this.ToFileResult(await labAppointments.GetResultFileAsync(id, testId, ct));

    [HttpDelete("lab/{id:int}/tests/{testId:int}/result-file")]
    [HasPermission(Permissions.AppointmentsUpdate)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteLabResultFile(int id, int testId, CancellationToken ct) =>
        this.ToActionResult(await labAppointments.RemoveResultFileAsync(id, testId, ct));

    // ---------------------------------------------------------------- Lab appointment review (the owner, once it's completed)

    [HttpPost("lab/{id:int}/review")]
    [HasPermission(Permissions.ReviewsCreate)]
    [ProducesResponseType<ReviewDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateLabAppointmentReview(int id, SaveReviewDto dto, CancellationToken ct) =>
        this.ToActionResult(await reviews.CreateAsync(ReviewTarget.Lab, id, dto, ct), r => StatusCode(StatusCodes.Status201Created, r));

    [HttpPut("lab/{id:int}/review")]
    [HasPermission(Permissions.ReviewsUpdate)]
    [ProducesResponseType<ReviewDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateLabAppointmentReview(int id, SaveReviewDto dto, CancellationToken ct) =>
        this.ToActionResult(await reviews.UpdateAsync(ReviewTarget.Lab, id, dto, ct));

    /// <summary>The owner, or an admin moderating.</summary>
    [HttpDelete("lab/{id:int}/review")]
    [HasPermission(Permissions.ReviewsUpdate, Permissions.ReviewsDelete)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteLabAppointmentReview(int id, CancellationToken ct) =>
        this.ToActionResult(await reviews.DeleteAsync(ReviewTarget.Lab, id, ct));
}

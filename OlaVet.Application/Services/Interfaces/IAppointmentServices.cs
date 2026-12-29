using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Appointment;
using OlaVet.Application.DTOs.Lab;
using OlaVet.Domain.Common;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>
/// Vet appointments. Pet owners see their own, vets the ones booked with them, admins all of them;
/// other roles see none. Dates without a time ("schedule for 5 January") are the clinic's local dates.
/// </summary>
public interface IVetAppointmentService
{
    /// <summary>Newest first.</summary>
    Task<Result<PagedResult<VetAppointmentDto>>> GetPagedAsync(int page, int pageSize, int? vetId = null, bool upcoming = false,
        CancellationToken ct = default);
    Task<Result<VetAppointmentDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<IReadOnlyList<VetAppointmentDto>>> GetByOwnerAsync(int ownerId, CancellationToken ct = default);

    /// <summary>A vet's appointments on a local date (the vet themselves or an admin).</summary>
    Task<Result<IReadOnlyList<VetAppointmentDto>>> GetScheduleAsync(int vetId, DateOnly date, CancellationToken ct = default);

    /// <summary>Pending and confirmed appointments in the next <paramref name="days"/> days, soonest first.</summary>
    Task<Result<IReadOnlyList<VetAppointmentDto>>> GetUpcomingAsync(int days, CancellationToken ct = default);

    /// <summary>Every vet appointment of a pet, newest first (its owner, a vet who treats it, or an admin).</summary>
    Task<Result<IReadOnlyList<VetAppointmentDto>>> GetPetHistoryAsync(int petId, CancellationToken ct = default);

    /// <summary>The vet's slots on a local date, each marked free or not. Shows no patient data.</summary>
    Task<Result<IReadOnlyList<TimeSlotDto>>> GetAvailableSlotsAsync(int vetId, DateOnly date, CancellationToken ct = default);

    /// <summary>
    /// Books a pending appointment: the pet must be the owner's, the vet active, and the time a free,
    /// future slot of the vet's hours. The vet's fee is paid from the owner's wallet.
    /// </summary>
    Task<Result<VetAppointmentDto>> CreateAsync(CreateVetAppointmentDto dto, CancellationToken ct = default);

    /// <summary>
    /// Moves the appointment along its lifecycle (see AppointmentWorkflow): the vet confirms, rejects, completes
    /// or marks a no-show; the owner or the vet cancels. Rejecting or cancelling refunds the fee. Repeating the
    /// current status changes nothing.
    /// </summary>
    Task<Result<VetAppointmentDto>> ChangeStatusAsync(int id, UpdateAppointmentStatusDto dto, CancellationToken ct = default);
}

/// <summary>
/// Lab appointments. Pet owners see their own, lab technicians their lab's, vets those of pets they treat,
/// admins all of them.
/// </summary>
public interface ILabAppointmentService
{
    /// <summary>Newest first.</summary>
    Task<Result<PagedResult<LabAppointmentSummaryDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default);
    Task<Result<LabAppointmentDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<IReadOnlyList<LabAppointmentSummaryDto>>> GetByOwnerAsync(int ownerId, CancellationToken ct = default);

    /// <summary>Pending and confirmed appointments in the next <paramref name="days"/> days, soonest first.</summary>
    Task<Result<IReadOnlyList<LabAppointmentSummaryDto>>> GetUpcomingAsync(int days, CancellationToken ct = default);

    /// <summary>
    /// Books a pending appointment with its tests; each test's fee is the list price less the lab's discount,
    /// fixed at booking time. The total is paid from the owner's wallet.
    /// </summary>
    Task<Result<LabAppointmentDto>> CreateAsync(CreateLabAppointmentDto dto, CancellationToken ct = default);

    /// <summary>
    /// As for vet appointments, with the lab's technicians in the vet's place. Completing needs every test's
    /// result recorded first.
    /// </summary>
    Task<Result<LabAppointmentDto>> ChangeStatusAsync(int id, UpdateAppointmentStatusDto dto, CancellationToken ct = default);

    /// <summary>
    /// The lab (its technicians, or an admin) records one test's result, once the appointment is confirmed and
    /// has taken place; a completed appointment's results can still be corrected. Anyone who can see the appointment can read them.
    /// </summary>
    Task<Result<LabAppointmentDto>> RecordResultAsync(int id, int labAppointmentTestId, RecordLabResultDto dto, CancellationToken ct = default);

    /// <summary>
    /// Attaches the lab's report file to one test, under the same rules as <see cref="RecordResultAsync"/>,
    /// replacing (and deleting) any earlier file.
    /// </summary>
    Task<Result<LabAppointmentDto>> SetResultFileAsync(int id, int labAppointmentTestId, FileUpload upload, CancellationToken ct = default);

    /// <summary>The test's report file, for anyone who can see the appointment.</summary>
    Task<Result<FileDownload>> GetResultFileAsync(int id, int labAppointmentTestId, CancellationToken ct = default);

    /// <summary>Removes the report file; refused when it is a completed appointment's only result for the test.</summary>
    Task<Result> RemoveResultFileAsync(int id, int labAppointmentTestId, CancellationToken ct = default);
}

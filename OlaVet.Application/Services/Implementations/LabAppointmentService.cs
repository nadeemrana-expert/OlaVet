using Microsoft.Extensions.Logging;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Appointment;
using OlaVet.Application.DTOs.Lab;
using OlaVet.Application.Mappings;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class LabAppointmentService(
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser,
    TimeProvider clock,
    ILogger<LabAppointmentService> logger) : ILabAppointmentService
{
    private const int MaxListed = 100;
    private const int MaxUpcomingDays = 90;

    public async Task<Result<PagedResult<LabAppointmentSummaryDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default)
    {
        if (Scope() is not { } scope)
        {
            return Result<PagedResult<LabAppointmentSummaryDto>>.Forbidden();
        }

        var paged = await unitOfWork.LabAppointments.GetPagedAsync(scope, page, pageSize, newestFirst: true, ct);
        return new PagedResult<LabAppointmentSummaryDto>(
            paged.Items.Select(a => a.ToSummaryDto()).ToList(), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<LabAppointmentDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var appointment = await unitOfWork.LabAppointments.GetWithDetailsAsync(id);
        return appointment is not null && await CanSeeAsync(appointment, ct)
            ? appointment.ToDto()
            : Result<LabAppointmentDto>.NotFound($"Lab appointment with ID {id} not found");
    }

    public async Task<Result<IReadOnlyList<LabAppointmentSummaryDto>>> GetByOwnerAsync(int ownerId, CancellationToken ct = default)
    {
        if (currentUser.IsOtherOwner(ownerId) || Scope() is not { } scope)
        {
            return Result<IReadOnlyList<LabAppointmentSummaryDto>>.Forbidden();
        }

        var paged = await unitOfWork.LabAppointments.GetPagedAsync(scope with { PetOwnerId = ownerId }, 1, MaxListed, newestFirst: true, ct);
        return Result<IReadOnlyList<LabAppointmentSummaryDto>>.Success(paged.Items.Select(a => a.ToSummaryDto()).ToList());
    }

    public async Task<Result<IReadOnlyList<LabAppointmentSummaryDto>>> GetUpcomingAsync(int days, CancellationToken ct = default)
    {
        if (Scope() is not { } scope)
        {
            return Result<IReadOnlyList<LabAppointmentSummaryDto>>.Forbidden();
        }

        var now = clock.GetUtcNow().UtcDateTime;
        var filter = scope with
        {
            FromUtc = now,
            ToUtc = now.AddDays(Math.Clamp(days, 1, MaxUpcomingDays)),
            Statuses = VetAppointmentService.Active,
        };
        var list = await unitOfWork.LabAppointments.ListAsync(filter, ct);
        return Result<IReadOnlyList<LabAppointmentSummaryDto>>.Success(list.Select(a => a.ToSummaryDto()).ToList());
    }

    public async Task<Result<LabAppointmentDto>> CreateAsync(CreateLabAppointmentDto dto, CancellationToken ct = default)
    {
        if (currentUser.IsOtherOwner(dto.PetOwnerId))
        {
            return Result<LabAppointmentDto>.Forbidden("You can only book appointments for your own pets.");
        }

        var owner = await unitOfWork.PetOwners.GetByIdAsync(dto.PetOwnerId, ct);
        if (owner is not { IsActive: true })
        {
            return Result<LabAppointmentDto>.Failure($"Pet owner with ID {dto.PetOwnerId} not found", ErrorType.Validation);
        }

        var pet = await unitOfWork.Pets.GetByIdAsync(dto.PetId, ct);
        if (pet is not { IsActive: true } || pet.PetOwnerId != owner.PetOwnerId)
        {
            return Result<LabAppointmentDto>.Failure($"Pet with ID {dto.PetId} not found for this owner", ErrorType.Validation);
        }

        var lab = await unitOfWork.Labs.GetByIdAsync(dto.LabId, ct);
        if (lab is not { IsActive: true })
        {
            return Result<LabAppointmentDto>.Failure($"Lab with ID {dto.LabId} not found", ErrorType.Validation);
        }

        var at = dto.AppointmentDateTime.UtcDateTime;
        var now = clock.GetUtcNow().UtcDateTime;
        if (at <= now)
        {
            return Result<LabAppointmentDto>.Failure("The appointment must be in the future", ErrorType.Validation);
        }

        if (at > now.AddYears(1))
        {
            return Result<LabAppointmentDto>.Failure("Appointments can be booked up to a year ahead", ErrorType.Validation);
        }

        var testIds = dto.TestIds.Distinct().ToList();
        var tests = (await unitOfWork.LabTests.FindAsync(t => testIds.Contains(t.LabTestId) && t.IsActive, ct))
            .ToDictionary(t => t.LabTestId);
        var unknown = testIds.Where(id => !tests.ContainsKey(id)).ToList();
        if (testIds.Count == 0 || unknown.Count > 0)
        {
            return Result<LabAppointmentDto>.Failure(
                testIds.Count == 0 ? "At least one test is required" : $"Unknown lab test(s): {string.Join(", ", unknown)}",
                ErrorType.Validation);
        }

        var appointment = new LabAppointment
        {
            PetId = pet.PetId,
            PetOwnerId = owner.PetOwnerId,
            LabId = lab.LabId,
            Status = AppointmentStatus.Pending,
            AppointmentDateTime = at,
            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim(),
            CreatedDate = now,
        };

        foreach (var id in testIds)
        {
            appointment.LabAppointmentTests.Add(new LabAppointmentTest
            {
                LabTestId = id,
                LabTest = tests[id],
                Fee = DiscountedFee(tests[id].TestFee, lab.Discount), // today's price, kept if the list price changes
            });
        }

        // The total is paid from the wallet when booking and refunded if the lab rejects or anyone cancels.
        var total = appointment.LabAppointmentTests.Sum(t => t.Fee);
        if (!owner.CanAfford(total))
        {
            return Result<LabAppointmentDto>.Failure(
                $"Your wallet balance ({Workflow.Money(owner.Wallet)}) doesn't cover the tests ({Workflow.Money(total)}).");
        }

        appointment.LabPayment = new LabPayment
        {
            PetOwnerId = owner.PetOwnerId,
            LabId = lab.LabId,
            Amount = total,
            PaymentDateTime = now,
            PaymentMethod = PaymentMethod.Wallet,
            TransactionId = Workflow.NewTransactionId("LAB"),
        };
        owner.Pay(total, Workflow.Reference($"Lab tests for {pet.Name} at {lab.LabName} ({testIds.Count})"), now);

        // One SaveChanges: appointment, tests, payment, balance and ledger row together.
        await unitOfWork.LabAppointments.AddAsync(appointment, ct);
        await unitOfWork.SaveChangesAsync(ct);

        appointment.Pet = pet;
        appointment.PetOwner = owner;
        appointment.Lab = lab;
        logger.LogInformation("Lab appointment {AppointmentId} booked for pet {PetId} at lab {LabId} with {TestCount} test(s)",
            appointment.LabAppointmentId, pet.PetId, lab.LabId, testIds.Count);
        return appointment.ToDto();
    }

    public async Task<Result<LabAppointmentDto>> ChangeStatusAsync(int id, UpdateAppointmentStatusDto dto, CancellationToken ct = default)
    {
        var appointment = await unitOfWork.LabAppointments.GetWithDetailsAsync(id);
        if (appointment is null || !await CanSeeAsync(appointment, ct))
        {
            return Result<LabAppointmentDto>.NotFound($"Lab appointment with ID {id} not found");
        }

        var isProvider = currentUser.IsAdmin() ||
                         (currentUser.IsInRole(RoleNames.LabTechnician) && currentUser.LabId == appointment.LabId);
        var isOwner = currentUser.IsPetOwner() && currentUser.PetOwnerId == appointment.PetOwnerId;
        var now = clock.GetUtcNow().UtcDateTime;

        if (AppointmentWorkflow.Check(appointment.Status, dto.Status, appointment.AppointmentDateTime, now, isProvider, isOwner, "lab") is { } refused)
        {
            return refused.As<LabAppointmentDto>();
        }

        if (appointment.Status == dto.Status)
        {
            return appointment.ToDto();
        }

        // Completed means the results are in: every booked test needs one first.
        if (dto.Status == AppointmentStatus.Completed && appointment.LabAppointmentTests.Any(t => t.TestResult is null))
        {
            return Result<LabAppointmentDto>.Failure("Record every test's result before completing the appointment.", ErrorType.Validation);
        }

        if (!Workflow.TryAppendNote(appointment.Notes, dto.Status.ToString(), dto.Notes, out var notes))
        {
            return Result<LabAppointmentDto>.Failure("The appointment's notes are full; shorten the note.", ErrorType.Validation);
        }

        var from = appointment.Status;
        appointment.Status = dto.Status;
        appointment.Notes = notes;
        if (dto.Status == AppointmentStatus.Completed)
        {
            appointment.CompletedDate = now;
        }

        if (AppointmentWorkflow.Refunds(dto.Status) && appointment.LabPayment is { } payment)
        {
            appointment.PetOwner.Refund(payment, $"Refund: lab appointment #{appointment.LabAppointmentId} {dto.Status.ToString().ToLowerInvariant()}", now);
        }

        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Lab appointment {AppointmentId} changed from {From} to {To} by user {UserId}",
            appointment.LabAppointmentId, from, dto.Status, currentUser.UserId);
        return appointment.ToDto();
    }

    public async Task<Result<LabAppointmentDto>> RecordResultAsync(int id, int labAppointmentTestId, RecordLabResultDto dto,
        CancellationToken ct = default)
    {
        var appointment = await unitOfWork.LabAppointments.GetWithDetailsAsync(id);
        if (appointment is null || !await CanSeeAsync(appointment, ct))
        {
            return Result<LabAppointmentDto>.NotFound($"Lab appointment with ID {id} not found");
        }

        if (!currentUser.IsAdmin() && !(currentUser.IsInRole(RoleNames.LabTechnician) && currentUser.LabId == appointment.LabId))
        {
            return Result<LabAppointmentDto>.Forbidden("Only the lab can record results.");
        }

        if (appointment.LabAppointmentTests.FirstOrDefault(t => t.LabAppointmentTestId == labAppointmentTestId) is not { } test)
        {
            return Result<LabAppointmentDto>.NotFound($"Test {labAppointmentTestId} isn't part of lab appointment {id}");
        }

        // Results come in once the lab has accepted the booking; a completed appointment can still be corrected.
        if (appointment.Status is not (AppointmentStatus.Confirmed or AppointmentStatus.Completed))
        {
            return Result<LabAppointmentDto>.Conflict($"Results can't be recorded for a {appointment.Status} appointment.");
        }

        var now = clock.GetUtcNow().UtcDateTime;
        if (appointment.AppointmentDateTime > now)
        {
            return Result<LabAppointmentDto>.Failure("The appointment hasn't taken place yet, so there's no result to record.", ErrorType.Validation);
        }

        test.TestResult = dto.TestResult.Trim();
        test.ResultDate = now;
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Result recorded for test {TestId} of lab appointment {AppointmentId} by user {UserId}",
            labAppointmentTestId, id, currentUser.UserId);
        return appointment.ToDto();
    }

    /// <summary>The list price less the lab's percentage discount, to the paisa.</summary>
    public static decimal DiscountedFee(decimal listPrice, decimal discountPercent) =>
        Math.Round(listPrice * (1 - Math.Clamp(discountPercent, 0, 100) / 100m), 2, MidpointRounding.AwayFromZero);

    // ------------------------------------------------------------------ helpers

    /// <summary>
    /// Which appointments the caller may list. Vets see their patients' lab work (pets they've had an
    /// appointment with). Null when they may see none.
    /// </summary>
    private LabAppointmentFilter? Scope()
    {
        if (currentUser.IsAdmin())
        {
            return new LabAppointmentFilter();
        }

        if (currentUser.IsPetOwner())
        {
            return currentUser.PetOwnerId is { } ownerId ? new LabAppointmentFilter { PetOwnerId = ownerId } : null;
        }

        if (currentUser.IsInRole(RoleNames.LabTechnician))
        {
            return currentUser.LabId is { } labId ? new LabAppointmentFilter { LabId = labId } : null;
        }

        if (currentUser.IsInRole(RoleNames.Vet))
        {
            return currentUser.VetId is { } vetId ? new LabAppointmentFilter { TreatedByVetId = vetId } : null;
        }

        return null;
    }

    private async Task<bool> CanSeeAsync(LabAppointment a, CancellationToken ct)
    {
        if (Scope() is not { } scope)
        {
            return false;
        }

        return (scope.PetOwnerId is null || scope.PetOwnerId == a.PetOwnerId) &&
               (scope.LabId is null || scope.LabId == a.LabId) &&
               (scope.TreatedByVetId is not { } vetId || await unitOfWork.VetAppointments.HasTreatedPetAsync(vetId, a.PetId, ct));
    }
}

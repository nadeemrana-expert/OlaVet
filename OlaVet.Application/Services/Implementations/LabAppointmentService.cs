using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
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
    IOptions<ClinicSettings> clinic,
    TimeProvider clock,
    IFileIntake fileIntake,
    ILogger<LabAppointmentService> logger) : ILabAppointmentService
{
    private const int MaxListed = 100;
    private const int MaxUpcomingDays = 90;

    public async Task<Result<PagedResult<LabAppointmentSummaryDto>>> GetPagedAsync(AppointmentListQuery query, CancellationToken ct = default)
    {
        if (Scope() is not { } scope)
        {
            return Result<PagedResult<LabAppointmentSummaryDto>>.Forbidden();
        }

        var upcomingFrom = ClinicTime.UpcomingFromUtc(forOwner: scope.PetOwnerId is not null, clock, clinic.Value.TimeZoneInfo);
        var agenda = query.When == AppointmentPeriod.FromToday;
        var filter = scope with
        {
            PetId = query.PetId,
            Statuses = query.Status is { } status ? [status] : agenda ? AppointmentWorkflow.TakesPlace : null,
            FromUtc = agenda ? ClinicTime.StartOfTodayUtc(clock, clinic.Value.TimeZoneInfo) : null,
            UpcomingFromUtc = query.When == AppointmentPeriod.Upcoming ? upcomingFrom : null,
            HistoryBeforeUtc = query.When == AppointmentPeriod.History ? upcomingFrom : null,
            Search = query.Search,
        };
        var paged = await unitOfWork.LabAppointments.GetPagedAsync(filter, query.Page, query.PageSize,
            newestFirst: query.When is null or AppointmentPeriod.History, ct);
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
            return Result<LabAppointmentDto>.Forbidden("You can only book for your own pets.");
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
        if (lab is null)
        {
            return Result<LabAppointmentDto>.Failure($"Lab with ID {dto.LabId} not found", ErrorType.Validation);
        }

        if (!lab.IsActive)
        {
            return Result<LabAppointmentDto>.Failure($"{lab.LabName} is closed and takes no new visits.", ErrorType.Validation);
        }

        var at = dto.AppointmentDateTime.UtcDateTime;
        var now = clock.GetUtcNow().UtcDateTime;
        if (at <= now)
        {
            return Result<LabAppointmentDto>.Failure("The visit must be in the future", ErrorType.Validation);
        }

        if (at > now.AddYears(1))
        {
            return Result<LabAppointmentDto>.Failure("Visits can be booked up to a year ahead", ErrorType.Validation);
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

        var settings = (await unitOfWork.LabTestSettings.FindAsync(s => s.LabId == lab.LabId && testIds.Contains(s.LabTestId), ct))
            .ToDictionary(s => s.LabTestId);
        var notOffered = testIds.Where(id => settings.GetValueOrDefault(id) is { IsOffered: false }).ToList();
        if (notOffered.Count > 0)
        {
            return Result<LabAppointmentDto>.Failure(
                $"{lab.LabName} doesn't offer: {string.Join(", ", notOffered.Select(id => tests[id].LabTestName))}", ErrorType.Validation);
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
                Fee = FeeAt(tests[id], settings.GetValueOrDefault(id), lab.Discount), // today's price, kept if it changes later
            });
        }

        // The total is paid from the wallet when booking and refunded if the lab rejects or anyone cancels.
        var total = appointment.LabAppointmentTests.Sum(t => t.Fee);
        if (Workflow.PriceChanged(dto.ExpectedTotal, total) is { } changed)
        {
            return Result<LabAppointmentDto>.Conflict(changed);
        }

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
        owner.Pay(total, LedgerText.LabTests(pet.Name, lab.LabName), now);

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

        // Completed means the results are in: every booked test needs one first (a text result, a report file, or both).
        if (dto.Status == AppointmentStatus.Completed && appointment.LabAppointmentTests.Any(t => !HasResult(t)))
        {
            return Result<LabAppointmentDto>.Failure("Enter every test's result first.", ErrorType.Validation);
        }

        if (!Workflow.TryAppendNote(appointment.Notes, AppointmentWorkflow.NoteLabel(dto.Status), dto.Notes, out var notes))
        {
            return Result<LabAppointmentDto>.Failure("The visit's notes are nearly full. Shorten what you wrote.", ErrorType.Validation);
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
            appointment.PetOwner.Refund(payment, LedgerText.LabTests(appointment.Pet.Name, appointment.Lab.LabName, refunded: true), now);
        }

        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Lab appointment {AppointmentId} changed from {From} to {To} by user {UserId}",
            appointment.LabAppointmentId, from, dto.Status, currentUser.UserId);
        return appointment.ToDto();
    }

    public async Task<Result<LabAppointmentDto>> RecordResultAsync(int id, int labAppointmentTestId, RecordLabResultDto dto,
        CancellationToken ct = default)
    {
        var (appointment, test, denied) = await FindTestForResultAsync(id, labAppointmentTestId, ct);
        if (denied is not null)
        {
            return denied;
        }

        test!.TestResult = dto.TestResult.Trim();
        test.ResultDate = clock.GetUtcNow().UtcDateTime;
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Result recorded for test {TestId} of lab appointment {AppointmentId} by user {UserId}",
            labAppointmentTestId, id, currentUser.UserId);
        return appointment!.ToDto();
    }

    public async Task<Result<LabAppointmentDto>> SetResultFileAsync(int id, int labAppointmentTestId, FileUpload upload,
        CancellationToken ct = default)
    {
        var (appointment, test, denied) = await FindTestForResultAsync(id, labAppointmentTestId, ct);
        if (denied is not null)
        {
            return denied;
        }

        var accepted = await fileIntake.AcceptAsync(upload, ct);
        if (!accepted.IsSuccess)
        {
            return accepted.As<LabAppointmentDto>();
        }

        // The new file, the test's change and the old file's removal are saved together.
        if (test!.ResultFile is { } previous)
        {
            unitOfWork.Files.Remove(previous);
        }

        unitOfWork.Files.Add(accepted.Data!);
        test.ResultFile = accepted.Data;
        test.ResultDate = clock.GetUtcNow().UtcDateTime;
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Result file {FileId} ({Bytes} bytes) attached to test {TestId} of lab appointment {AppointmentId} by user {UserId}",
            accepted.Data!.StoredFileId, accepted.Data.SizeBytes, labAppointmentTestId, id, currentUser.UserId);
        return appointment!.ToDto();
    }

    public async Task<Result<FileDownload>> GetResultFileAsync(int id, int labAppointmentTestId, CancellationToken ct = default)
    {
        var appointment = await unitOfWork.LabAppointments.GetWithDetailsAsync(id);
        if (appointment is null || !await CanSeeAsync(appointment, ct))
        {
            return Result<FileDownload>.NotFound($"Lab appointment with ID {id} not found");
        }

        var test = appointment.LabAppointmentTests.FirstOrDefault(t => t.LabAppointmentTestId == labAppointmentTestId);
        return test is null
            ? Result<FileDownload>.NotFound($"Test {labAppointmentTestId} isn't part of lab appointment {id}")
            : await unitOfWork.Files.DownloadAsync(test.ResultFile, $"Test {labAppointmentTestId} has no result file", ct);
    }

    public async Task<Result> RemoveResultFileAsync(int id, int labAppointmentTestId, CancellationToken ct = default)
    {
        var (appointment, test, denied) = await FindTestForResultAsync(id, labAppointmentTestId, ct);
        if (denied is not null)
        {
            return Result.Failure(denied.Error!, denied.ErrorType);
        }

        if (test!.ResultFile is not { } file)
        {
            return Result.NotFound($"Test {labAppointmentTestId} has no result file");
        }

        // A completed appointment keeps a result for every test.
        if (appointment!.Status == AppointmentStatus.Completed && test.TestResult is null)
        {
            return Result.Conflict("This file is the only result of a finished test. Attach another one or write the result first.");
        }

        test.ResultFile = null;
        unitOfWork.Files.Remove(file);
        await unitOfWork.SaveChangesAsync(ct);
        return Result.Success();
    }

    /// <summary>What a lab charges for a test: its own fee, or the catalogue's list price, less the lab's discount.</summary>
    public static decimal FeeAt(LabTest test, LabTestSetting? setting, decimal discountPercent) =>
        DiscountedFee(setting?.Fee ?? test.TestFee, discountPercent);

    /// <summary>The list price less the lab's percentage discount, to the paisa.</summary>
    public static decimal DiscountedFee(decimal listPrice, decimal discountPercent) =>
        Math.Round(listPrice * (1 - Math.Clamp(discountPercent, 0, 100) / 100m), 2, MidpointRounding.AwayFromZero);

    // ------------------------------------------------------------------ helpers

    private static bool HasResult(LabAppointmentTest test) => test.TestResult is not null || test.ResultFileId is not null || test.ResultFile is not null;

    /// <summary>
    /// The appointment and test if the caller may enter a result for it now: the lab (or an admin), once the
    /// booking is confirmed and its time has passed. A completed appointment's results can still be corrected.
    /// </summary>
    private async Task<(LabAppointment? Appointment, LabAppointmentTest? Test, Result<LabAppointmentDto>? Denied)> FindTestForResultAsync(
        int id, int labAppointmentTestId, CancellationToken ct)
    {
        var appointment = await unitOfWork.LabAppointments.GetWithDetailsAsync(id);
        if (appointment is null || !await CanSeeAsync(appointment, ct))
        {
            return (null, null, Result<LabAppointmentDto>.NotFound($"Lab appointment with ID {id} not found"));
        }

        if (!currentUser.IsAdmin() && !(currentUser.IsInRole(RoleNames.LabTechnician) && currentUser.LabId == appointment.LabId))
        {
            return (null, null, Result<LabAppointmentDto>.Forbidden("Only the lab can enter results."));
        }

        if (appointment.LabAppointmentTests.FirstOrDefault(t => t.LabAppointmentTestId == labAppointmentTestId) is not { } test)
        {
            return (null, null, Result<LabAppointmentDto>.NotFound($"Test {labAppointmentTestId} isn't part of lab appointment {id}"));
        }

        if (appointment.Status is not (AppointmentStatus.Confirmed or AppointmentStatus.Completed))
        {
            return (null, null, Result<LabAppointmentDto>.Conflict("Results can only be entered for a confirmed visit."));
        }

        if (appointment.AppointmentDateTime > clock.GetUtcNow().UtcDateTime)
        {
            return (null, null, Result<LabAppointmentDto>.Failure("The visit hasn't taken place yet, so there is no result to enter.", ErrorType.Validation));
        }

        return (appointment, test, null);
    }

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

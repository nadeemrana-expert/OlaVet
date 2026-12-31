using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Appointment;
using OlaVet.Application.Mappings;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class VetAppointmentService(
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser,
    IOptions<ClinicSettings> clinic,
    TimeProvider clock,
    ILogger<VetAppointmentService> logger) : IVetAppointmentService
{
    /// <summary>Appointments that hold their slot.</summary>
    internal static readonly AppointmentStatus[] Active = [AppointmentStatus.Pending, AppointmentStatus.Confirmed];

    private const int MaxListed = 100;
    private const int MaxUpcomingDays = 90;

    private TimeZoneInfo Zone => clinic.Value.TimeZoneInfo;

    public async Task<Result<PagedResult<VetAppointmentDto>>> GetPagedAsync(VetAppointmentListQuery query, CancellationToken ct = default)
    {
        // A filter narrows what you may see, never replaces it: a vet can't ask for a colleague's list.
        if (Scope() is not { } scope || (query.VetId is not null && scope.VetId is not null && scope.VetId != query.VetId))
        {
            return Result<PagedResult<VetAppointmentDto>>.Forbidden();
        }

        var upcomingFrom = ClinicTime.UpcomingFromUtc(forOwner: scope.PetOwnerId is not null, clock, Zone);
        var agenda = query.When == AppointmentPeriod.FromToday;
        var filter = scope with
        {
            VetId = scope.VetId ?? query.VetId,
            PetId = query.PetId,
            Statuses = query.Status is { } status ? [status] : agenda ? AppointmentWorkflow.TakesPlace : null,
            FromUtc = agenda ? ClinicTime.StartOfTodayUtc(clock, Zone) : null,
            UpcomingFromUtc = query.When == AppointmentPeriod.Upcoming ? upcomingFrom : null,
            HistoryBeforeUtc = query.When == AppointmentPeriod.History ? upcomingFrom : null,
            Search = query.Search,
        };
        var paged = await unitOfWork.VetAppointments.GetPagedAsync(filter, query.Page, query.PageSize,
            newestFirst: query.When is null or AppointmentPeriod.History, ct);
        return new PagedResult<VetAppointmentDto>(paged.Items.Select(a => a.ToDto()).ToList(), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<VetAppointmentDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var appointment = await unitOfWork.VetAppointments.GetWithDetailsAsync(id);
        return appointment is not null && CanSee(appointment)
            ? appointment.ToDto()
            : Result<VetAppointmentDto>.NotFound($"Vet appointment with ID {id} not found");
    }

    public async Task<Result<IReadOnlyList<VetAppointmentDto>>> GetByOwnerAsync(int ownerId, CancellationToken ct = default)
    {
        if (currentUser.IsOtherOwner(ownerId) || Scope() is not { } scope)
        {
            return Result<IReadOnlyList<VetAppointmentDto>>.Forbidden();
        }

        var paged = await unitOfWork.VetAppointments.GetPagedAsync(scope with { PetOwnerId = ownerId }, 1, MaxListed, newestFirst: true, ct);
        return Result<IReadOnlyList<VetAppointmentDto>>.Success(paged.Items.Select(a => a.ToDto()).ToList());
    }

    public async Task<Result<IReadOnlyList<VetAppointmentDto>>> GetScheduleAsync(int vetId, DateOnly date, CancellationToken ct = default)
    {
        // A schedule names every patient of the day: only the vet and admins see it. Owners book from the slots.
        var allowed = currentUser.IsAdmin() || (currentUser.IsInRole(RoleNames.Vet) && currentUser.VetId == vetId);
        if (!allowed)
        {
            return Result<IReadOnlyList<VetAppointmentDto>>.Forbidden();
        }

        if (!IsSensibleDate(date))
        {
            return Result<IReadOnlyList<VetAppointmentDto>>.Failure(BadDate, ErrorType.Validation);
        }

        var (fromUtc, toUtc) = ClinicTime.DayRangeUtc(date, Zone);
        var list = await unitOfWork.VetAppointments.ListAsync(new VetAppointmentFilter { VetId = vetId, FromUtc = fromUtc, ToUtc = toUtc }, ct);
        return Result<IReadOnlyList<VetAppointmentDto>>.Success(list.Select(a => a.ToDto()).ToList());
    }

    public async Task<Result<IReadOnlyList<VetAppointmentDto>>> GetUpcomingAsync(int days, CancellationToken ct = default)
    {
        if (Scope() is not { } scope)
        {
            return Result<IReadOnlyList<VetAppointmentDto>>.Forbidden();
        }

        var now = clock.GetUtcNow().UtcDateTime;
        var filter = scope with { FromUtc = now, ToUtc = now.AddDays(Math.Clamp(days, 1, MaxUpcomingDays)), Statuses = Active };
        var list = await unitOfWork.VetAppointments.ListAsync(filter, ct);
        return Result<IReadOnlyList<VetAppointmentDto>>.Success(list.Select(a => a.ToDto()).ToList());
    }

    public async Task<Result<IReadOnlyList<VetAppointmentDto>>> GetPetHistoryAsync(int petId, CancellationToken ct = default)
    {
        var pet = await unitOfWork.Pets.GetByIdAsync(petId, ct);
        var visible = pet is not null && (
            currentUser.IsAdmin() ||
            (currentUser.IsPetOwner() && currentUser.PetOwnerId == pet.PetOwnerId) ||
            (currentUser.IsInRole(RoleNames.Vet) && currentUser.VetId is { } vetId &&
             await unitOfWork.VetAppointments.HasTreatedPetAsync(vetId, petId, ct)));

        if (!visible)
        {
            // Like GET /pets/{id}: someone else's pet looks the same as a missing one.
            return Result<IReadOnlyList<VetAppointmentDto>>.NotFound($"Pet with ID {petId} not found");
        }

        var list = await unitOfWork.VetAppointments.ListAsync(new VetAppointmentFilter { PetId = petId }, ct);
        return Result<IReadOnlyList<VetAppointmentDto>>.Success(list.OrderByDescending(a => a.AppointmentDateTime).Select(a => a.ToDto()).ToList());
    }

    public async Task<Result<IReadOnlyList<TimeSlotDto>>> GetAvailableSlotsAsync(int vetId, DateOnly date, CancellationToken ct = default)
    {
        if (!IsSensibleDate(date))
        {
            return Result<IReadOnlyList<TimeSlotDto>>.Failure(BadDate, ErrorType.Validation);
        }

        var vet = await unitOfWork.Vets.GetWithDetailsAsync(vetId);
        if (vet is not { IsActive: true })
        {
            return Result<IReadOnlyList<TimeSlotDto>>.NotFound($"Vet with ID {vetId} not found");
        }

        if (!await TakesBookingsAsync(vetId, ct))
        {
            return Result<IReadOnlyList<TimeSlotDto>>.Failure(NotTakingBookings(vet), ErrorType.Validation);
        }

        var (fromUtc, toUtc) = ClinicTime.DayRangeUtc(date, Zone);
        var booked = (await unitOfWork.VetAppointments.ListAsync(
                new VetAppointmentFilter { VetId = vetId, FromUtc = fromUtc, ToUtc = toUtc, Statuses = Active }, ct))
            .Select(a => a.AppointmentDateTime)
            .ToHashSet();

        var now = clock.GetUtcNow().UtcDateTime;
        var slots = ClinicTime.VetSlots(vet.Availabilities, date, Zone)
            .Select(s => new TimeSlotDto
            {
                StartTime = s.StartUtc,
                EndTime = s.EndUtc,
                IsAvailable = s.StartUtc > now && !booked.Contains(s.StartUtc),
            })
            .ToList();

        return Result<IReadOnlyList<TimeSlotDto>>.Success(slots);
    }

    public async Task<Result<VetAppointmentDto>> CreateAsync(CreateVetAppointmentDto dto, CancellationToken ct = default)
    {
        if (currentUser.IsOtherOwner(dto.PetOwnerId))
        {
            return Result<VetAppointmentDto>.Forbidden("You can only book for your own pets.");
        }

        var owner = await unitOfWork.PetOwners.GetByIdAsync(dto.PetOwnerId, ct);
        if (owner is not { IsActive: true })
        {
            return Result<VetAppointmentDto>.Failure($"Pet owner with ID {dto.PetOwnerId} not found", ErrorType.Validation);
        }

        var pet = await unitOfWork.Pets.GetByIdAsync(dto.PetId, ct);
        if (pet is not { IsActive: true } || pet.PetOwnerId != owner.PetOwnerId)
        {
            return Result<VetAppointmentDto>.Failure($"Pet with ID {dto.PetId} not found for this owner", ErrorType.Validation);
        }

        var vet = await unitOfWork.Vets.GetWithDetailsAsync(dto.VetId);
        if (vet is not { IsActive: true })
        {
            return Result<VetAppointmentDto>.Failure($"Vet with ID {dto.VetId} not found", ErrorType.Validation);
        }

        if (!await TakesBookingsAsync(vet.VetId, ct))
        {
            return Result<VetAppointmentDto>.Failure(NotTakingBookings(vet), ErrorType.Validation);
        }

        var at = dto.AppointmentDateTime.UtcDateTime;
        var now = clock.GetUtcNow().UtcDateTime;
        if (at <= now)
        {
            return Result<VetAppointmentDto>.Failure("The visit must be in the future", ErrorType.Validation);
        }

        if (at > now.AddYears(1))
        {
            return Result<VetAppointmentDto>.Failure("Visits can be booked up to a year ahead", ErrorType.Validation);
        }

        var localDate = ClinicTime.LocalDate(dto.AppointmentDateTime, Zone);
        if (!ClinicTime.VetSlots(vet.Availabilities, localDate, Zone).Any(s => s.StartUtc == at))
        {
            return Result<VetAppointmentDto>.Failure(
                $"{vet.VetName} has no slot starting at that time. Pick one from the available slots.", ErrorType.Validation);
        }

        // Checked here for a clear message; the partial unique index still catches two bookings racing (409).
        if (!await unitOfWork.VetAppointments.IsTimeSlotAvailableAsync(vet.VetId, at))
        {
            return Result<VetAppointmentDto>.Conflict("Someone has just booked that time. Choose another.");
        }

        if (Workflow.PriceChanged(dto.ExpectedTotal, vet.Fee) is { } changed)
        {
            return Result<VetAppointmentDto>.Conflict(changed);
        }

        // The fee is paid from the wallet when booking and refunded if the vet rejects or anyone cancels.
        if (!owner.CanAfford(vet.Fee))
        {
            return Result<VetAppointmentDto>.Failure(
                $"Your wallet balance ({Workflow.Money(owner.Wallet)}) doesn't cover the fee ({Workflow.Money(vet.Fee)}).");
        }

        var appointment = new VetAppointment
        {
            PetId = pet.PetId,
            PetOwnerId = pet.PetOwnerId,
            VetId = vet.VetId,
            AppointmentType = dto.AppointmentType,
            Status = AppointmentStatus.Pending,
            AppointmentDateTime = at,
            Reason = Trimmed(dto.Reason),
            Notes = Trimmed(dto.Notes),
            CreatedDate = now,
            VetPayment = new VetPayment
            {
                PetOwnerId = owner.PetOwnerId,
                VetId = vet.VetId,
                Amount = vet.Fee,
                PaymentDateTime = now,
                PaymentMethod = PaymentMethod.Wallet,
                TransactionId = Workflow.NewTransactionId("VET"),
            },
        };

        owner.Pay(vet.Fee, LedgerText.VetVisit(pet.Name, vet.VetName, TimeZoneInfo.ConvertTimeFromUtc(at, Zone)), now);

        // One SaveChanges: the appointment, the payment, the balance and the ledger row are written together,
        // and the owner's row version rejects a concurrent spend of the same money (409).
        await unitOfWork.VetAppointments.AddAsync(appointment, ct);
        await unitOfWork.SaveChangesAsync(ct);

        appointment.Pet = pet;
        appointment.Vet = vet;
        appointment.PetOwner = owner;
        logger.LogInformation("Vet appointment {AppointmentId} booked for pet {PetId} with vet {VetId} at {At:o}",
            appointment.VetAppointmentId, pet.PetId, vet.VetId, at);
        return appointment.ToDto();
    }

    public async Task<Result<VetAppointmentDto>> ChangeStatusAsync(int id, UpdateAppointmentStatusDto dto, CancellationToken ct = default)
    {
        var appointment = await unitOfWork.VetAppointments.GetWithDetailsAsync(id);
        if (appointment is null || !CanSee(appointment))
        {
            return Result<VetAppointmentDto>.NotFound($"Vet appointment with ID {id} not found");
        }

        var isProvider = currentUser.IsAdmin() || (currentUser.IsInRole(RoleNames.Vet) && currentUser.VetId == appointment.VetId);
        var isOwner = currentUser.IsPetOwner() && currentUser.PetOwnerId == appointment.PetOwnerId;
        var now = clock.GetUtcNow().UtcDateTime;

        if (AppointmentWorkflow.Check(appointment.Status, dto.Status, appointment.AppointmentDateTime, now, isProvider, isOwner, "vet") is { } refused)
        {
            return refused.As<VetAppointmentDto>();
        }

        if (appointment.Status == dto.Status)
        {
            return appointment.ToDto(); // already there: repeating the request changes nothing
        }

        if (!Workflow.TryAppendNote(appointment.Notes, AppointmentWorkflow.NoteLabel(dto.Status), dto.Notes, out var notes))
        {
            return Result<VetAppointmentDto>.Failure("The visit's notes are nearly full. Shorten what you wrote.", ErrorType.Validation);
        }

        var from = appointment.Status;
        appointment.Status = dto.Status;
        appointment.Notes = notes;
        if (dto.Status == AppointmentStatus.Completed)
        {
            appointment.CompletedDate = now;
        }

        if (AppointmentWorkflow.Refunds(dto.Status) && appointment.VetPayment is { } payment)
        {
            var localTime = TimeZoneInfo.ConvertTimeFromUtc(appointment.AppointmentDateTime, Zone);
            appointment.PetOwner.Refund(payment, LedgerText.VetVisit(appointment.Pet.Name, appointment.Vet.VetName, localTime, refunded: true), now);
        }

        await unitOfWork.SaveChangesAsync(ct); // the appointment's row version rejects a concurrent change (409)
        logger.LogInformation("Vet appointment {AppointmentId} changed from {From} to {To} by user {UserId}",
            appointment.VetAppointmentId, from, dto.Status, currentUser.UserId);
        return appointment.ToDto();
    }

    // ------------------------------------------------------------------ helpers

    /// <summary>
    /// Which appointments the caller may list. Null when they may see none: other roles, and owners or vets
    /// whose account isn't linked to a profile.
    /// </summary>
    private VetAppointmentFilter? Scope()
    {
        if (currentUser.IsAdmin())
        {
            return new VetAppointmentFilter();
        }

        if (currentUser.IsPetOwner())
        {
            return currentUser.PetOwnerId is { } ownerId ? new VetAppointmentFilter { PetOwnerId = ownerId } : null;
        }

        if (currentUser.IsInRole(RoleNames.Vet))
        {
            return currentUser.VetId is { } vetId ? new VetAppointmentFilter { VetId = vetId } : null;
        }

        return null;
    }

    private async Task<bool> TakesBookingsAsync(int vetId, CancellationToken ct) =>
        (await unitOfWork.Vets.GetTakingBookingsAsync([vetId], ct)).Contains(vetId);

    private static string NotTakingBookings(Vet vet) => $"{vet.VetName} is no longer taking bookings. Choose another vet.";

    private bool CanSee(VetAppointment a) => Scope() is { } scope &&
        (scope.PetOwnerId is null || scope.PetOwnerId == a.PetOwnerId) &&
        (scope.VetId is null || scope.VetId == a.VetId);

    private const string BadDate = "Date must be between 2000-01-01 and 2100-12-31";

    /// <summary>Keeps day-to-UTC conversions away from DateOnly.MinValue/MaxValue, where they would overflow.</summary>
    private static bool IsSensibleDate(DateOnly date) => date.Year is >= 2000 and <= 2100;

    private static string? Trimmed(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

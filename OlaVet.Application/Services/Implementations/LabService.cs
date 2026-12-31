using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Lab;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.Mappings;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class LabService(
    IUnitOfWork unitOfWork, ICurrentUser currentUser, IOptions<ClinicSettings> clinic, TimeProvider clock, ILogger<LabService> logger)
    : ILabService
{
    private const int RecentAppointments = 10;

    public async Task<Result<PagedResult<LabDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default)
    {
        var paged = await unitOfWork.Labs.GetPagedAsync(page, pageSize,
            currentUser.IsAdmin() ? null : l => l.IsActive, l => l.LabName, cancellationToken: ct);
        return new PagedResult<LabDto>(await WithRatings(paged.Items), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<IReadOnlyList<LabDto>>> GetAllAsync(CancellationToken ct = default) =>
        Result<IReadOnlyList<LabDto>>.Success(await WithRatings((await unitOfWork.Labs.FindAsync(l => l.IsActive, ct)).OrderBy(l => l.LabName)));

    public async Task<Result<LabDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var lab = await unitOfWork.Labs.GetByIdAsync(id, ct);
        return lab is null ? NotFound<LabDto>(id) : await OneAsync(lab, ct); // closed ones too: past visits link here
    }

    public async Task<Result<LabDto>> CreateAsync(SaveLabDto dto, CancellationToken ct = default)
    {
        if (await NumberTakenAsync(dto.ContactNumber, exceptLabId: null, ct))
        {
            return Result<LabDto>.Conflict("Another lab has this phone number already.");
        }

        var lab = new Lab();
        lab.Apply(dto);
        await unitOfWork.Labs.AddAsync(lab, ct);
        await unitOfWork.SaveChangesAsync(ct);
        return lab.ToDto(rating: null);
    }

    public async Task<Result<LabDto>> UpdateAsync(int id, SaveLabDto dto, CancellationToken ct = default)
    {
        // Its own staff hold LabsUpdate too, for what they offer and charge.
        if (!currentUser.IsAdmin())
        {
            return Result<LabDto>.Forbidden("Only an administrator can change a lab's details.");
        }

        var lab = await unitOfWork.Labs.GetByIdAsync(id, ct);
        if (lab is null)
        {
            return NotFound<LabDto>(id);
        }

        if (await NumberTakenAsync(dto.ContactNumber, exceptLabId: id, ct))
        {
            return Result<LabDto>.Conflict("Another lab has this phone number already.");
        }

        lab.Apply(dto);
        await unitOfWork.SaveChangesAsync(ct);
        return await OneAsync(lab, ct);
    }

    public async Task<Result<LabDto>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default)
    {
        if (!currentUser.IsAdmin())
        {
            return Result<LabDto>.Forbidden("Only an administrator can close or reopen a lab.");
        }

        var lab = await unitOfWork.Labs.GetByIdAsync(id, ct);
        if (lab is null)
        {
            return NotFound<LabDto>(id);
        }

        if (lab.IsActive != isActive)
        {
            lab.IsActive = isActive;
            await unitOfWork.SaveChangesAsync(ct);
            logger.LogInformation("Lab {LabId} {Change} by user {UserId}", id, isActive ? "reopened" : "closed", currentUser.UserId);
        }

        return await OneAsync(lab, ct);
    }

    private async Task<LabDto> OneAsync(Lab lab, CancellationToken ct)
    {
        var dto = (await WithRatings([lab]))[0];
        if (!currentUser.IsAdmin())
        {
            return dto;
        }

        // Counted like the upcoming list it links to: from the start of today.
        var today = ClinicTime.StartOfTodayUtc(clock, clinic.Value.TimeZoneInfo);
        return dto with
        {
            UpcomingVisits = await unitOfWork.LabAppointments.CountAsync(a => a.LabId == lab.LabId && a.AppointmentDateTime >= today &&
                (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed), ct),
        };
    }

    /// <summary>The database refuses it as well, but can't say what is taken.</summary>
    private async Task<bool> NumberTakenAsync(string number, int? exceptLabId, CancellationToken ct)
    {
        var trimmed = number.Trim();
        return await unitOfWork.Labs.AnyAsync(x => x.ContactNumber == trimmed && x.LabId != exceptLabId, ct);
    }

    public async Task<Result<LabDetailsDto>> GetDetailsAsync(int id, CancellationToken ct = default)
    {
        var lab = await unitOfWork.Labs.GetByIdAsync(id, ct);
        if (lab is null)
        {
            return NotFound<LabDetailsDto>(id);
        }

        // Appointments name other people's pets and owners: admins and this lab's technicians see all of them,
        // a pet owner sees only their own, everyone else sees none.
        var seesAll = currentUser.IsAdmin() || (currentUser.IsInRole(RoleNames.LabTechnician) && currentUser.LabId == id);
        int? ownerFilter = seesAll ? null : currentUser.IsPetOwner() ? currentUser.PetOwnerId ?? -1 : -1;

        var appointments = await unitOfWork.Labs.GetRecentAppointmentsAsync(id, ownerFilter, RecentAppointments);
        var total = await unitOfWork.Labs.CountAppointmentsAsync(id, ownerFilter);
        var dto = (await WithRatings([lab]))[0];

        return new LabDetailsDto
        {
            LabId = dto.LabId, LabName = dto.LabName, LabAddress = dto.LabAddress, ContactNumber = dto.ContactNumber,
            Specialization = dto.Specialization, Discount = dto.Discount, WaitTime = dto.WaitTime,
            Experience = dto.Experience, IsActive = dto.IsActive, AverageRating = dto.AverageRating,
            ReviewCount = dto.ReviewCount,
            TotalAppointments = total,
            Appointments = appointments.Select(a => new LabAppointmentListItemDto
            {
                LabAppointmentId = a.LabAppointmentId,
                AppointmentDateTime = a.AppointmentDateTime,
                Status = a.Status.ToString(),
                PetName = a.Pet?.Name,
                OwnerName = a.PetOwner?.OwnerName,
            }).ToList(),
        };
    }

    public async Task<Result<IReadOnlyList<LabDto>>> GetTopRatedAsync(int count, CancellationToken ct = default) =>
        Result<IReadOnlyList<LabDto>>.Success(await WithRatings(await unitOfWork.Labs.GetTopRatedAsync(Math.Clamp(count, 1, 50))));

    public async Task<Result<IReadOnlyList<LabDto>>> SearchAsync(string term, CancellationToken ct = default) =>
        string.IsNullOrWhiteSpace(term)
            ? Result<IReadOnlyList<LabDto>>.Failure("Search term is required", ErrorType.Validation)
            : Result<IReadOnlyList<LabDto>>.Success(await WithRatings(await unitOfWork.Labs.SearchAsync(term.Trim(), includeClosed: currentUser.IsAdmin())));

    public async Task<Result<IReadOnlyList<LabDto>>> GetBySpecializationAsync(string specialization, CancellationToken ct = default) =>
        Result<IReadOnlyList<LabDto>>.Success(await WithRatings(await unitOfWork.Labs.GetBySpecializationAsync(specialization.Trim())));

    public async Task<Result<IReadOnlyList<ReviewDto>>> GetReviewsAsync(int id, CancellationToken ct = default) =>
        Result<IReadOnlyList<ReviewDto>>.Success((await unitOfWork.Reviews.GetLabReviewsAsync(id)).Select(r => r.ToDto()).ToList());

    public async Task<Result<RatingDistributionDto>> GetRatingDistributionAsync(int id, CancellationToken ct = default) =>
        (await unitOfWork.Reviews.GetRatingDistributionAsync(ReviewTarget.Lab, id)).ToDto();

    private async Task<IReadOnlyList<LabDto>> WithRatings(IEnumerable<Lab> labs)
    {
        var list = labs.ToList();
        var ratings = await unitOfWork.Reviews.GetRatingSummariesAsync(ReviewTarget.Lab, list.Select(l => l.LabId).ToList());
        return list.Select(l => l.ToDto(ratings.GetValueOrDefault(l.LabId))).ToList();
    }

    private static Result<T> NotFound<T>(int id) => Result<T>.NotFound($"Lab with ID {id} not found");

    public async Task<Result<IReadOnlyList<LabTestDto>>> GetTestsAsync(int? labId, CancellationToken ct = default)
    {
        Lab? lab = null;
        if (labId is { } id)
        {
            lab = await unitOfWork.Labs.GetByIdAsync(id, ct);
            if (lab is null)
            {
                return NotFound<IReadOnlyList<LabTestDto>>(id);
            }
        }

        var settings = lab is null ? [] : await SettingsAsync(lab.LabId, ct);
        var tests = await unitOfWork.LabTests.FindAsync(t => t.IsActive, ct);
        return Result<IReadOnlyList<LabTestDto>>.Success(tests
            .Where(t => settings.GetValueOrDefault(t.LabTestId) is not { IsOffered: false })
            .OrderBy(t => t.LabTestName)
            .Select(t => new LabTestDto
            {
                LabTestId = t.LabTestId,
                LabTestName = t.LabTestName,
                LabTestType = t.LabTestType,
                LabTestDescription = t.LabTestDescription,
                ListPrice = t.TestFee,
                // The same rule as booking.
                Price = LabAppointmentService.FeeAt(t, settings.GetValueOrDefault(t.LabTestId), lab?.Discount ?? 0),
                TurnaroundTimeHours = t.TurnaroundTimeHours,
            })
            .ToList());
    }

    public async Task<Result<IReadOnlyList<LabTestSettingDto>>> GetTestSettingsAsync(int id, CancellationToken ct = default)
    {
        var lab = await unitOfWork.Labs.GetByIdAsync(id, ct);
        if (CheckManages(lab, id) is { } denied)
        {
            return denied.As<IReadOnlyList<LabTestSettingDto>>();
        }

        var settings = await SettingsAsync(id, ct);
        var tests = await unitOfWork.LabTests.FindAsync(t => t.IsActive, ct);
        return Result<IReadOnlyList<LabTestSettingDto>>.Success(tests
            .OrderBy(t => t.LabTestName)
            .Select(t => ToSettingDto(lab!, t, settings.GetValueOrDefault(t.LabTestId)))
            .ToList());
    }

    public async Task<Result<LabTestSettingDto>> UpdateTestSettingAsync(int id, int testId, UpdateLabTestSettingDto dto, CancellationToken ct = default)
    {
        var lab = await unitOfWork.Labs.GetByIdAsync(id, ct);
        if (CheckManages(lab, id) is { } denied)
        {
            return denied.As<LabTestSettingDto>();
        }

        var test = await unitOfWork.LabTests.GetByIdAsync(testId, ct);
        if (test is not { IsActive: true })
        {
            return Result<LabTestSettingDto>.NotFound($"Lab test with ID {testId} not found");
        }

        var setting = await unitOfWork.LabTestSettings.FirstOrDefaultAsync(s => s.LabId == id && s.LabTestId == testId, ct);
        if (setting is null)
        {
            setting = new LabTestSetting { LabId = id, LabTestId = testId };
            await unitOfWork.LabTestSettings.AddAsync(setting, ct);
        }

        setting.IsOffered = dto.IsOffered;
        setting.Fee = dto.Fee == test.TestFee ? null : dto.Fee; // the list price typed in means "follow the catalogue"
        await unitOfWork.SaveChangesAsync(ct);
        return ToSettingDto(lab!, test, setting);
    }

    private async Task<Dictionary<int, LabTestSetting>> SettingsAsync(int labId, CancellationToken ct) =>
        (await unitOfWork.LabTestSettings.FindAsync(s => s.LabId == labId, ct)).ToDictionary(s => s.LabTestId);

    private static LabTestSettingDto ToSettingDto(Lab lab, LabTest test, LabTestSetting? setting) => new()
    {
        LabTestId = test.LabTestId,
        LabTestName = test.LabTestName,
        LabTestType = test.LabTestType,
        IsOffered = setting?.IsOffered ?? true,
        ListPrice = test.TestFee,
        Fee = setting?.Fee,
        Price = LabAppointmentService.FeeAt(test, setting, lab.Discount),
    };

    /// <summary>Null when the lab exists and the user runs it: one of its technicians, or an admin.</summary>
    private Result<LabDto>? CheckManages(Lab? lab, int id)
    {
        if (lab is null)
        {
            return NotFound<LabDto>(id);
        }

        var manages = currentUser.IsAdmin() || (currentUser.IsInRole(RoleNames.LabTechnician) && currentUser.LabId == id);
        return manages ? null : Result<LabDto>.Forbidden("Only this lab's technicians can change its tests.");
    }
}

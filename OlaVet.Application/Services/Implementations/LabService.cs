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

public class LabService(IUnitOfWork unitOfWork, ICurrentUser currentUser) : ILabService
{
    private const int RecentAppointments = 10;

    public async Task<Result<PagedResult<LabDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default)
    {
        var paged = await unitOfWork.Labs.GetPagedAsync(page, pageSize, l => l.IsActive, l => l.LabName, cancellationToken: ct);
        return new PagedResult<LabDto>(await WithRatings(paged.Items), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<IReadOnlyList<LabDto>>> GetAllAsync(CancellationToken ct = default) =>
        Result<IReadOnlyList<LabDto>>.Success(await WithRatings((await unitOfWork.Labs.FindAsync(l => l.IsActive, ct)).OrderBy(l => l.LabName)));

    public async Task<Result<LabDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var lab = await unitOfWork.Labs.GetByIdAsync(id, ct);
        return lab is { IsActive: true } ? (await WithRatings([lab]))[0] : NotFound<LabDto>(id);
    }

    public async Task<Result<LabDetailsDto>> GetDetailsAsync(int id, CancellationToken ct = default)
    {
        var lab = await unitOfWork.Labs.GetByIdAsync(id, ct);
        if (lab is not { IsActive: true })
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
            : Result<IReadOnlyList<LabDto>>.Success(await WithRatings(await unitOfWork.Labs.SearchAsync(term.Trim())));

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
        decimal discount = 0;
        if (labId is { } id)
        {
            var lab = await unitOfWork.Labs.GetByIdAsync(id, ct);
            if (lab is not { IsActive: true })
            {
                return Result<IReadOnlyList<LabTestDto>>.NotFound($"Lab with ID {id} not found");
            }

            discount = lab.Discount;
        }

        var tests = await unitOfWork.LabTests.FindAsync(t => t.IsActive, ct);
        return Result<IReadOnlyList<LabTestDto>>.Success(tests
            .OrderBy(t => t.LabTestName)
            .Select(t => new LabTestDto
            {
                LabTestId = t.LabTestId,
                LabTestName = t.LabTestName,
                LabTestType = t.LabTestType,
                LabTestDescription = t.LabTestDescription,
                ListPrice = t.TestFee,
                Price = LabAppointmentService.DiscountedFee(t.TestFee, discount), // the same rule as booking
                TurnaroundTimeHours = t.TurnaroundTimeHours,
            })
            .ToList());
    }
}

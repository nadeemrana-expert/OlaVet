using System.Linq.Expressions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.DTOs.Vet;
using OlaVet.Application.Mappings;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class VetService(
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser,
    IOptions<ClinicSettings> clinic,
    ILogger<VetService> logger) : IVetService
{
    public async Task<Result<PagedResult<VetDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default)
    {
        var paged = await unitOfWork.Vets.GetPagedAsync(page, pageSize, Listed, v => v.VetName, cancellationToken: ct);
        var dtos = await WithRatings(paged.Items);
        return new PagedResult<VetDto>(dtos, paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<IReadOnlyList<VetDto>>> GetAllAsync(CancellationToken ct = default) =>
        Result<IReadOnlyList<VetDto>>.Success(await WithRatings((await unitOfWork.Vets.FindAsync(Listed, ct)).OrderBy(v => v.VetName)));

    public async Task<Result<VetDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var vet = await unitOfWork.Vets.GetByIdAsync(id, ct);
        return vet is { IsActive: true }
            ? (await WithRatings([vet]))[0]
            : NotFound<VetDto>(id);
    }

    public async Task<Result<VetDetailsDto>> GetDetailsAsync(int id, CancellationToken ct = default)
    {
        var vet = await unitOfWork.Vets.GetWithDetailsAsync(id);
        if (vet is not { IsActive: true })
        {
            return NotFound<VetDetailsDto>(id);
        }

        var ratings = await unitOfWork.Reviews.GetRatingSummariesAsync(ReviewTarget.Vet, [id]);
        var takesBookings = (await unitOfWork.Vets.GetTakingBookingsAsync([id], ct)).Contains(id);
        return vet.ToDetailsDto(ratings.GetValueOrDefault(id), takesBookings);
    }

    public async Task<Result<IReadOnlyList<VetDto>>> GetTopRatedAsync(int count, CancellationToken ct = default) =>
        Result<IReadOnlyList<VetDto>>.Success(await WithRatings(await unitOfWork.Vets.GetTopRatedAsync(Math.Clamp(count, 1, 50))));

    public async Task<Result<IReadOnlyList<VetDto>>> SearchAsync(string term, CancellationToken ct = default) =>
        string.IsNullOrWhiteSpace(term)
            ? Result<IReadOnlyList<VetDto>>.Failure("Search term is required", ErrorType.Validation)
            : Result<IReadOnlyList<VetDto>>.Success(await WithRatings(await unitOfWork.Vets.SearchAsync(term.Trim(), bookableOnly: !currentUser.IsAdmin())));

    public async Task<Result<IReadOnlyList<VetDto>>> GetBySpecializationAsync(string specialization, CancellationToken ct = default) =>
        Result<IReadOnlyList<VetDto>>.Success(await WithRatings(await unitOfWork.Vets.GetBySpecializationAsync(specialization.Trim(), bookableOnly: !currentUser.IsAdmin())));

    public async Task<Result<IReadOnlyList<VetDto>>> GetAvailableAsync(DateTimeOffset at, CancellationToken ct = default)
    {
        // Schedules are local wall-clock times, so compare in the clinic's time zone, not UTC.
        var local = TimeZoneInfo.ConvertTime(at, clinic.Value.TimeZoneInfo).DateTime;
        return Result<IReadOnlyList<VetDto>>.Success(await WithRatings(await unitOfWork.Vets.GetAvailableVetsAsync(local)));
    }

    public async Task<Result<IReadOnlyList<ReviewDto>>> GetReviewsAsync(int id, CancellationToken ct = default)
    {
        var reviews = await unitOfWork.Reviews.GetVetReviewsAsync(id);
        return Result<IReadOnlyList<ReviewDto>>.Success(reviews.Select(r => r.ToDto()).ToList());
    }

    public async Task<Result<RatingDistributionDto>> GetRatingDistributionAsync(int id, CancellationToken ct = default) =>
        (await unitOfWork.Reviews.GetRatingDistributionAsync(ReviewTarget.Vet, id)).ToDto();

    public async Task<Result<VetDto>> CreateAsync(CreateVetDto dto, CancellationToken ct = default)
    {
        if (await LicenseTaken(dto.LicenseNumber, exceptVetId: null, ct))
        {
            return Result<VetDto>.Conflict("A vet with this license number already exists.");
        }

        var vet = new Vet();
        vet.Apply(new UpdateVetDto
        {
            VetName = dto.VetName, Specialization = dto.Specialization, ClinicLocation = dto.ClinicLocation,
            Fee = dto.Fee, ContactNumber = dto.ContactNumber, Email = dto.Email,
            YearsOfExperience = dto.YearsOfExperience, LicenseNumber = dto.LicenseNumber,
        });

        await unitOfWork.Vets.AddAsync(vet, ct);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Vet {VetId} created", vet.VetId);
        return vet.ToDto(rating: null, takesBookings: true);
    }

    public async Task<Result<VetDto>> UpdateAsync(int id, UpdateVetDto dto, CancellationToken ct = default)
    {
        // A vet may edit only their own profile; admins may edit any.
        if (currentUser.IsInRole(RoleNames.Vet) && !currentUser.IsAdmin() && currentUser.VetId != id)
        {
            return Result<VetDto>.Forbidden("You can only edit your own profile.");
        }

        var vet = await unitOfWork.Vets.GetByIdAsync(id, ct);
        if (vet is not { IsActive: true })
        {
            return NotFound<VetDto>(id);
        }

        if (await LicenseTaken(dto.LicenseNumber, exceptVetId: id, ct))
        {
            return Result<VetDto>.Conflict("A vet with this license number already exists.");
        }

        vet.Apply(dto);
        await unitOfWork.SaveChangesAsync(ct);
        return (await WithRatings([vet]))[0];
    }

    public async Task<Result<IReadOnlyList<AvailabilityDto>>> ReplaceAvailabilityAsync(int id, ReplaceAvailabilityDto dto,
        CancellationToken ct = default)
    {
        if (!currentUser.IsAdmin() && !(currentUser.IsInRole(RoleNames.Vet) && currentUser.VetId == id))
        {
            return Result<IReadOnlyList<AvailabilityDto>>.Forbidden("You can only change your own hours.");
        }

        var vet = await unitOfWork.Vets.GetWithDetailsAsync(id);
        if (vet is not { IsActive: true })
        {
            return NotFound<IReadOnlyList<AvailabilityDto>>(id);
        }

        // Update windows in place where (day, start) matches, so the unique index on (vet, day, start) never
        // sees a delete and an insert of the same key in one save; remove the rest, add the new ones.
        var wanted = dto.Windows.ToDictionary(w => (w.DayOfWeek, w.StartTime));
        foreach (var existing in vet.Availabilities.ToList())
        {
            if (wanted.Remove((existing.DayOfWeek, existing.StartTime), out var window))
            {
                existing.EndTime = window.EndTime;
                existing.SlotDurationMinutes = window.SlotDurationMinutes;
                existing.IsAvailable = true;
            }
            else
            {
                vet.Availabilities.Remove(existing); // an orphaned window is deleted
            }
        }

        foreach (var window in wanted.Values)
        {
            vet.Availabilities.Add(new VetAvailability
            {
                DayOfWeek = window.DayOfWeek,
                StartTime = window.StartTime,
                EndTime = window.EndTime,
                SlotDurationMinutes = window.SlotDurationMinutes,
                IsAvailable = true,
            });
        }

        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Vet {VetId} now has {Count} availability window(s)", id, dto.Windows.Count);
        return Result<IReadOnlyList<AvailabilityDto>>.Success(vet.Availabilities.ToDtos());
    }

    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var vet = await unitOfWork.Vets.GetByIdAsync(id, ct);
        if (vet is not { IsActive: true })
        {
            return Result.NotFound($"Vet with ID {id} not found");
        }

        unitOfWork.Vets.SoftDelete(vet);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Vet {VetId} deleted", id);
        return Result.Success();
    }

    // ------------------------------------------------------------------ helpers

    /// <summary>
    /// The vets a list shows: those who take bookings. Admins also get deactivated ones, marked as such, or they
    /// couldn't manage them. Looking a vet up by id works for everyone: past visits link there.
    /// </summary>
    private Expression<Func<Vet, bool>> Listed => currentUser.IsAdmin() ? v => v.IsActive : Vet.TakesBookings;

    /// <summary>Maps vets to DTOs with their ratings, fetched for all of them in one grouped query.</summary>
    private async Task<IReadOnlyList<VetDto>> WithRatings(IEnumerable<Vet> vets)
    {
        var list = vets.ToList();
        var ratings = await unitOfWork.Reviews.GetRatingSummariesAsync(ReviewTarget.Vet, list.Select(v => v.VetId).ToList());
        var takingBookings = await unitOfWork.Vets.GetTakingBookingsAsync(list.Select(v => v.VetId).ToList());
        return list.Select(v => v.ToDto(ratings.GetValueOrDefault(v.VetId), takingBookings.Contains(v.VetId))).ToList();
    }

    private async Task<bool> LicenseTaken(string? license, int? exceptVetId, CancellationToken ct) =>
        !string.IsNullOrWhiteSpace(license) &&
        await unitOfWork.Vets.AnyAsync(v => v.LicenseNumber == license && v.VetId != exceptVetId, ct);

    private static Result<T> NotFound<T>(int id) => Result<T>.NotFound($"Vet with ID {id} not found");
}

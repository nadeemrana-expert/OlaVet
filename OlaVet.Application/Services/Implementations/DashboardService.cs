using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Dashboard;
using OlaVet.Application.Queries;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class DashboardService(
    IDashboardQueries queries,
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser,
    IOptions<ClinicSettings> clinic,
    TimeProvider clock) : IDashboardService
{
    private const string NotLinked = "Your account isn't linked to a profile yet.";
    private const int MaxRangeDays = 366;

    private static readonly AppointmentCountsDto None = new(0, 0, 0, 0, 0, 0, 0, 0);

    private TimeZoneInfo Zone => clinic.Value.TimeZoneInfo;

    public async Task<Result<DashboardStatsDto>> GetStatsAsync(CancellationToken ct = default)
    {
        if (currentUser.IsAdmin())
        {
            return await queries.GetAdminStatsAsync(ct);
        }

        if (currentUser.IsPetOwner())
        {
            return currentUser.PetOwnerId is { } ownerId
                ? await queries.GetPetOwnerStatsAsync(ownerId, clock.GetUtcNow().UtcDateTime, ct)
                : Result<DashboardStatsDto>.Forbidden(NotLinked);
        }

        if (currentUser.IsInRole(RoleNames.Vet))
        {
            return currentUser.VetId is { } vetId
                ? await queries.GetVetStatsAsync(vetId, Periods(), ct)
                : Result<DashboardStatsDto>.Forbidden(NotLinked);
        }

        if (currentUser.IsInRole(RoleNames.LabTechnician))
        {
            return currentUser.LabId is { } labId
                ? await queries.GetLabStatsAsync(labId, ct)
                : Result<DashboardStatsDto>.Forbidden(NotLinked);
        }

        if (currentUser.IsInRole(RoleNames.StoreManager))
        {
            return currentUser.StoreId is { } storeId
                ? await queries.GetStoreStatsAsync(storeId, ct)
                : Result<DashboardStatsDto>.Forbidden(NotLinked);
        }

        return Result<DashboardStatsDto>.Forbidden();
    }

    public async Task<Result<AppointmentStatsDto>> GetAppointmentStatsAsync(CancellationToken ct = default)
    {
        // Null scope = the caller sees no appointments of that kind (zero counts); a role whose profile isn't linked is refused.
        (VetAppointmentFilter? Vet, LabAppointmentFilter? Lab)? scopes = currentUser switch
        {
            _ when currentUser.IsAdmin() => (new VetAppointmentFilter(), new LabAppointmentFilter()),
            _ when currentUser.IsPetOwner() => currentUser.PetOwnerId is { } ownerId
                ? (new VetAppointmentFilter { PetOwnerId = ownerId }, new LabAppointmentFilter { PetOwnerId = ownerId })
                : null,
            _ when currentUser.IsInRole(RoleNames.Vet) => currentUser.VetId is { } vetId
                ? (new VetAppointmentFilter { VetId = vetId }, new LabAppointmentFilter { TreatedByVetId = vetId })
                : null,
            _ when currentUser.IsInRole(RoleNames.LabTechnician) => currentUser.LabId is { } labId
                ? (null, new LabAppointmentFilter { LabId = labId })
                : null,
            _ => (null, null),
        };

        if (scopes is not { } scope)
        {
            return Result<AppointmentStatsDto>.Forbidden(NotLinked);
        }

        var (vetScope, labScope) = scope;

        var periods = Periods();
        return new AppointmentStatsDto(
            vetScope is null ? None : await queries.CountVetAppointmentsAsync(vetScope, periods, ct),
            labScope is null ? None : await queries.CountLabAppointmentsAsync(labScope, periods, ct));
    }

    public async Task<Result<PaymentStatsDto>> GetPaymentStatsAsync(DateOnly? startDate, DateOnly? endDate, CancellationToken ct = default)
    {
        var end = endDate ?? Today();
        var start = startDate ?? end.AddDays(-29);
        if (start > end || end.DayNumber - start.DayNumber >= MaxRangeDays || start.Year < 2000 || end.Year > 2100)
        {
            return Result<PaymentStatsDto>.Failure(
                $"Pick a start date on or before the end date, at most {MaxRangeDays} days apart.", ErrorType.Validation);
        }

        var (fromUtc, toUtc) = ClinicTime.DayRangeUtc(start, Zone, end.DayNumber - start.DayNumber + 1);
        var s = await unitOfWork.Payments.GetPaymentStatisticsAsync(fromUtc, toUtc);
        return new PaymentStatsDto(new PeriodDto(start, end), s.TotalRevenue, s.VetRevenue, s.LabRevenue, s.StoreRevenue,
            s.TotalTransactions, s.AverageTransactionAmount);
    }

    public async Task<Result<IReadOnlyList<RevenueDayDto>>> GetRevenueTrendAsync(int days, CancellationToken ct = default)
    {
        days = Math.Clamp(days, 1, 365);
        var first = Today().AddDays(1 - days);
        var (fromUtc, toUtc) = ClinicTime.DayRangeUtc(first, Zone, days);

        // Grouped here, not in SQL, because a "day" is a local day and the offset can change within the range (DST).
        var byDay = (await queries.GetPaymentsAsync(fromUtc, toUtc, ct))
            .GroupBy(p => (Day: ClinicTime.LocalDate(new DateTimeOffset(p.PaidAtUtc, TimeSpan.Zero), Zone), p.Kind))
            .ToDictionary(g => g.Key, g => g.Sum(p => p.Amount));

        decimal Sum(DateOnly day, PaymentKind kind) => byDay.GetValueOrDefault((day, kind));

        var trend = Enumerable.Range(0, days)
            .Select(first.AddDays)
            .Select(day => new RevenueDayDto(day, Sum(day, PaymentKind.Vet), Sum(day, PaymentKind.Lab), Sum(day, PaymentKind.Store)))
            .ToList();
        return Result<IReadOnlyList<RevenueDayDto>>.Success(trend);
    }

    public async Task<Result<IReadOnlyList<RecentReviewDto>>> GetRecentReviewsAsync(int count, CancellationToken ct = default)
    {
        var reviews = await unitOfWork.Reviews.GetRecentReviewsAsync(Math.Clamp(count, 1, 50), ReviewScope());
        return Result<IReadOnlyList<RecentReviewDto>>.Success(reviews
            .Select(r => new RecentReviewDto(r.ReviewType, r.ReviewId, r.EntityId, r.EntityName, r.Rating, r.Comments,
                r.ReviewDateTime, r.OwnerName))
            .ToList());
    }

    public async Task<Result<TopPerformersDto>> GetTopPerformersAsync(int count, CancellationToken ct = default)
    {
        count = Math.Clamp(count, 1, 20);
        var vets = await unitOfWork.Vets.GetTopRatedAsync(count);
        var labs = await unitOfWork.Labs.GetTopRatedAsync(count);
        var stores = await unitOfWork.Stores.GetTopRatedAsync(count);
        return new TopPerformersDto(
            vets.Select(v => new TopVetDto(v.VetId, v.VetName, v.Specialization)).ToList(),
            labs.Select(l => new TopLabDto(l.LabId, l.LabName, l.Specialization)).ToList(),
            stores.Select(s => new TopStoreDto(s.StoreId, s.StoreName, s.StoreAddress)).ToList());
    }

    /// <summary>Species of the pets the user is connected to: the clinic's for an admin, a vet's own patients.</summary>
    public async Task<Result<IReadOnlyList<SpeciesCountDto>>> GetSpeciesDistributionAsync(CancellationToken ct = default) =>
        Result<IReadOnlyList<SpeciesCountDto>>.Success(await queries.GetSpeciesDistributionAsync(currentUser.ToCareScope(), ct));

    // ------------------------------------------------------------------ helpers

    /// <summary>Reviews about the vet, lab or store the user runs, or written by the pet owner; all for an admin.</summary>
    private ReviewScope ReviewScope() =>
        currentUser.IsAdmin()
            ? Domain.Interfaces.ReviewScope.Everyone
            : new ReviewScope
            {
                VetId = currentUser.IsInRole(RoleNames.Vet) ? currentUser.VetId : null,
                LabId = currentUser.IsInRole(RoleNames.LabTechnician) ? currentUser.LabId : null,
                StoreId = currentUser.IsInRole(RoleNames.StoreManager) ? currentUser.StoreId : null,
                PetOwnerId = currentUser.IsPetOwner() ? currentUser.PetOwnerId : null,
            };

    private DateOnly Today() => ClinicTime.LocalDate(clock.GetUtcNow(), Zone);

    private StatsPeriods Periods()
    {
        var today = Today();
        var (todayFrom, end) = ClinicTime.DayRangeUtc(today, Zone);
        return new StatsPeriods(
            TodayFromUtc: todayFrom,
            EndUtc: end,
            WeekFromUtc: ClinicTime.DayRangeUtc(today.AddDays(-6), Zone).FromUtc,
            MonthFromUtc: ClinicTime.DayRangeUtc(today.AddDays(-29), Zone).FromUtc);
    }
}

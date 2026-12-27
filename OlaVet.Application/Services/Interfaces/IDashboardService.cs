using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Dashboard;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>
/// Dashboard numbers, scoped to the caller: an owner's own records, a vet's appointments and patients, a lab
/// technician's lab, a store manager's store; admins see everything. Days are the clinic's local days.
/// </summary>
public interface IDashboardService
{
    Task<Result<DashboardStatsDto>> GetStatsAsync(CancellationToken ct = default);
    Task<Result<AppointmentStatsDto>> GetAppointmentStatsAsync(CancellationToken ct = default);

    /// <summary>Totals for local dates <paramref name="startDate"/>..<paramref name="endDate"/> inclusive (default: the last 30 days).</summary>
    Task<Result<PaymentStatsDto>> GetPaymentStatsAsync(DateOnly? startDate, DateOnly? endDate, CancellationToken ct = default);

    /// <summary>Revenue per local day for the last <paramref name="days"/> days (1-365), oldest first, every day present.</summary>
    Task<Result<IReadOnlyList<RevenueDayDto>>> GetRevenueTrendAsync(int days, CancellationToken ct = default);

    Task<Result<IReadOnlyList<RecentReviewDto>>> GetRecentReviewsAsync(int count, CancellationToken ct = default);
    Task<Result<TopPerformersDto>> GetTopPerformersAsync(int count, CancellationToken ct = default);
    Task<Result<IReadOnlyList<SpeciesCountDto>>> GetSpeciesDistributionAsync(CancellationToken ct = default);
}

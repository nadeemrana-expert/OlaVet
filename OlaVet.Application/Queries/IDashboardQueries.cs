using OlaVet.Application.DTOs.Dashboard;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Queries;

/// <summary>
/// Read-only aggregate queries for the dashboard, run as SQL counts and sums (implemented in Infrastructure).
/// They take explicit scopes and UTC instants; deciding who sees what, and what "today" is, is the
/// dashboard service's job.
/// </summary>
public interface IDashboardQueries
{
    Task<AdminStatsDto> GetAdminStatsAsync(CancellationToken ct = default);
    Task<PetOwnerStatsDto> GetPetOwnerStatsAsync(int petOwnerId, DateTime nowUtc, CancellationToken ct = default);
    Task<VetStatsDto> GetVetStatsAsync(int vetId, StatsPeriods periods, CancellationToken ct = default);
    Task<LabTechnicianStatsDto> GetLabStatsAsync(int labId, CancellationToken ct = default);
    Task<StoreManagerStatsDto> GetStoreStatsAsync(int storeId, CancellationToken ct = default);

    Task<AppointmentCountsDto> CountVetAppointmentsAsync(VetAppointmentFilter scope, StatsPeriods periods, CancellationToken ct = default);
    Task<AppointmentCountsDto> CountLabAppointmentsAsync(LabAppointmentFilter scope, StatsPeriods periods, CancellationToken ct = default);

    Task<IReadOnlyList<SpeciesCountDto>> GetSpeciesDistributionAsync(CareScope scope, CancellationToken ct = default);

    /// <summary>Every payment (not refunded) in [fromUtc, toUtc): its kind, instant and amount, for grouping by local day.</summary>
    Task<IReadOnlyList<PaymentEntry>> GetPaymentsAsync(DateTime fromUtc, DateTime toUtc, CancellationToken ct = default);
}

/// <summary>UTC bounds of the clinic's local periods. All end at the end of the local today.</summary>
public sealed record StatsPeriods(DateTime TodayFromUtc, DateTime EndUtc, DateTime WeekFromUtc, DateTime MonthFromUtc);

public enum PaymentKind { Vet, Lab, Store }

public sealed record PaymentEntry(PaymentKind Kind, DateTime PaidAtUtc, decimal Amount);

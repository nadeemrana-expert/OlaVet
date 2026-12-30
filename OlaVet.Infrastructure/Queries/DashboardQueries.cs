using Microsoft.EntityFrameworkCore;
using OlaVet.Application.DTOs.Dashboard;
using OlaVet.Application.Queries;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Repositories;

namespace OlaVet.Infrastructure.Queries;

/// <summary>
/// Dashboard aggregates as SQL COUNT / SUM queries, nothing loaded into memory. One DbContext can't run queries
/// in parallel, so they run one after another; each is a cheap indexed count.
/// </summary>
public class DashboardQueries(OlaVetDbContext context) : IDashboardQueries
{
    private static readonly AppointmentStatus[] Active = [AppointmentStatus.Pending, AppointmentStatus.Confirmed];

    /// <summary>Nobody comes to these, so they don't count among a day's or a week's appointments.</summary>
    private static readonly AppointmentStatus[] CalledOff = [AppointmentStatus.Cancelled, AppointmentStatus.Rejected];

    public async Task<AdminStatsDto> GetAdminStatsAsync(CancellationToken ct = default) => new(
        PetOwners: await context.PetOwners.CountAsync(o => o.IsActive, ct),
        Vets: await context.Vets.CountAsync(v => v.IsActive, ct),
        Pets: await context.Pets.CountAsync(p => p.IsActive, ct),
        Labs: await context.Labs.CountAsync(l => l.IsActive, ct),
        Stores: await context.Stores.CountAsync(s => s.IsActive, ct),
        VetAppointments: await context.VetAppointments.CountAsync(ct),
        LabAppointments: await context.LabAppointments.CountAsync(ct),
        MedicineOrders: await context.MedicineOrders.CountAsync(ct),
        Medicines: await context.Medicines.CountAsync(m => m.IsActive, ct));

    public async Task<PetOwnerStatsDto> GetPetOwnerStatsAsync(int petOwnerId, DateTime nowUtc, CancellationToken ct = default)
    {
        var upcomingVet = await context.VetAppointments.CountAsync(
            a => a.PetOwnerId == petOwnerId && a.AppointmentDateTime >= nowUtc && Active.Contains(a.Status), ct);
        var upcomingLab = await context.LabAppointments.CountAsync(
            a => a.PetOwnerId == petOwnerId && a.AppointmentDateTime >= nowUtc && Active.Contains(a.Status), ct);

        return new PetOwnerStatsDto(
            Pets: await context.Pets.CountAsync(p => p.IsActive && p.PetOwnerId == petOwnerId, ct),
            VetAppointments: await context.VetAppointments.CountAsync(a => a.PetOwnerId == petOwnerId, ct),
            LabAppointments: await context.LabAppointments.CountAsync(a => a.PetOwnerId == petOwnerId, ct),
            MedicineOrders: await context.MedicineOrders.CountAsync(o => o.PetOwnerId == petOwnerId, ct),
            UpcomingAppointments: upcomingVet + upcomingLab,
            WalletBalance: await context.PetOwners.Where(o => o.PetOwnerId == petOwnerId).Select(o => o.Wallet).FirstOrDefaultAsync(ct));
    }

    public async Task<VetStatsDto> GetVetStatsAsync(int vetId, StatsPeriods periods, CancellationToken ct = default)
    {
        var mine = context.VetAppointments.Where(a => a.VetId == vetId);
        var kept = mine.Where(a => !CalledOff.Contains(a.Status));
        return new VetStatsDto(
            TodayAppointments: await kept.CountAsync(a => a.AppointmentDateTime >= periods.TodayFromUtc && a.AppointmentDateTime < periods.EndUtc, ct),
            WeekAppointments: await kept.CountAsync(a => a.AppointmentDateTime >= periods.WeekFromUtc && a.AppointmentDateTime < periods.EndUtc, ct),
            VetAppointments: await mine.CountAsync(ct),
            TotalPatients: await mine.Select(a => a.PetId).Distinct().CountAsync(ct));
    }

    public async Task<LabTechnicianStatsDto> GetLabStatsAsync(int labId, CancellationToken ct = default)
    {
        // Tests of cancelled, rejected or no-show appointments will never get a result, so they aren't "pending".
        var tests = context.LabAppointmentTests.Where(t => t.LabAppointment.LabId == labId);
        return new LabTechnicianStatsDto(
            LabAppointments: await context.LabAppointments.CountAsync(a => a.LabId == labId, ct),
            PendingTests: await tests.CountAsync(t => t.TestResult == null &&
                (Active.Contains(t.LabAppointment.Status) || t.LabAppointment.Status == AppointmentStatus.Completed), ct),
            CompletedTests: await tests.CountAsync(t => t.TestResult != null, ct));
    }

    public async Task<StoreManagerStatsDto> GetStoreStatsAsync(int storeId, CancellationToken ct = default) => new(
        MedicineOrders: await context.MedicineOrders.CountAsync(o => o.StoreId == storeId, ct),
        PendingOrders: await context.MedicineOrders.CountAsync(o => o.StoreId == storeId && o.Status == OrderStatus.Pending, ct),
        Medicines: await context.Inventories.CountAsync(i => i.StoreId == storeId && i.Quantity > 0 && i.Medicine.IsActive, ct));

    public async Task<AppointmentCountsDto> CountVetAppointmentsAsync(VetAppointmentFilter scope, StatsPeriods periods,
        CancellationToken ct = default)
    {
        var q = context.VetAppointments.AsNoTracking().Apply(scope);
        var kept = q.Where(a => !CalledOff.Contains(a.Status));
        return new AppointmentCountsDto(
            Today: await kept.CountAsync(a => a.AppointmentDateTime >= periods.TodayFromUtc && a.AppointmentDateTime < periods.EndUtc, ct),
            ThisWeek: await kept.CountAsync(a => a.AppointmentDateTime >= periods.WeekFromUtc && a.AppointmentDateTime < periods.EndUtc, ct),
            ThisMonth: await kept.CountAsync(a => a.AppointmentDateTime >= periods.MonthFromUtc && a.AppointmentDateTime < periods.EndUtc, ct),
            Completed: await q.CountAsync(a => a.Status == AppointmentStatus.Completed, ct),
            Scheduled: await q.CountAsync(a => Active.Contains(a.Status), ct),
            Cancelled: await q.CountAsync(a => a.Status == AppointmentStatus.Cancelled, ct),
            Rejected: await q.CountAsync(a => a.Status == AppointmentStatus.Rejected, ct),
            NoShow: await q.CountAsync(a => a.Status == AppointmentStatus.NoShow, ct));
    }

    public async Task<AppointmentCountsDto> CountLabAppointmentsAsync(LabAppointmentFilter scope, StatsPeriods periods,
        CancellationToken ct = default)
    {
        var q = context.LabAppointments.AsNoTracking().Apply(scope, context);
        var kept = q.Where(a => !CalledOff.Contains(a.Status));
        return new AppointmentCountsDto(
            Today: await kept.CountAsync(a => a.AppointmentDateTime >= periods.TodayFromUtc && a.AppointmentDateTime < periods.EndUtc, ct),
            ThisWeek: await kept.CountAsync(a => a.AppointmentDateTime >= periods.WeekFromUtc && a.AppointmentDateTime < periods.EndUtc, ct),
            ThisMonth: await kept.CountAsync(a => a.AppointmentDateTime >= periods.MonthFromUtc && a.AppointmentDateTime < periods.EndUtc, ct),
            Completed: await q.CountAsync(a => a.Status == AppointmentStatus.Completed, ct),
            Scheduled: await q.CountAsync(a => Active.Contains(a.Status), ct),
            Cancelled: await q.CountAsync(a => a.Status == AppointmentStatus.Cancelled, ct),
            Rejected: await q.CountAsync(a => a.Status == AppointmentStatus.Rejected, ct),
            NoShow: await q.CountAsync(a => a.Status == AppointmentStatus.NoShow, ct));
    }

    public async Task<IReadOnlyList<SpeciesCountDto>> GetSpeciesDistributionAsync(CareScope scope, CancellationToken ct = default) =>
        await context.Pets
            .Where(scope.Pets)
            .Where(p => p.IsActive)
            .GroupBy(p => p.Species)
            .OrderByDescending(g => g.Count()).ThenBy(g => g.Key) // order before projecting: EF can't sort by a record's constructor arguments
            .Select(g => new SpeciesCountDto(g.Key, g.Count()))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<PaymentEntry>> GetPaymentsAsync(DateTime fromUtc, DateTime toUtc, CancellationToken ct = default)
    {
        var vet = await context.VetPayments.Where(p => p.RefundedAt == null && p.PaymentDateTime >= fromUtc && p.PaymentDateTime < toUtc)
            .Select(p => new PaymentEntry(PaymentKind.Vet, p.PaymentDateTime, p.Amount)).ToListAsync(ct);
        var lab = await context.LabPayments.Where(p => p.RefundedAt == null && p.PaymentDateTime >= fromUtc && p.PaymentDateTime < toUtc)
            .Select(p => new PaymentEntry(PaymentKind.Lab, p.PaymentDateTime, p.Amount)).ToListAsync(ct);
        var store = await context.StorePayments.Where(p => p.RefundedAt == null && p.PaymentDateTime >= fromUtc && p.PaymentDateTime < toUtc)
            .Select(p => new PaymentEntry(PaymentKind.Store, p.PaymentDateTime, p.Amount)).ToListAsync(ct);
        return [.. vet, .. lab, .. store];
    }
}

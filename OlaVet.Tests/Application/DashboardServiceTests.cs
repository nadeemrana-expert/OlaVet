using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Dashboard;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Implementations;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Queries;
using OlaVet.Infrastructure.Repositories;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Application;

/// <summary>
/// The dashboard service with the real (EF) dashboard queries on the in-memory database. The clinic is in
/// Asia/Karachi (UTC+5) and "now" is Monday 5 January 2026, 10:00 local (05:00 UTC).
/// </summary>
public sealed class DashboardServiceTests : IDisposable
{
    private static readonly IOptions<ClinicSettings> Karachi = Options.Create(new ClinicSettings { TimeZone = "Asia/Karachi" });
    private static readonly DateTimeOffset Now = new(2026, 1, 5, 5, 0, 0, TimeSpan.Zero);

    private readonly OlaVetDbContext _db = new(new DbContextOptionsBuilder<OlaVetDbContext>()
        .UseInMemoryDatabase($"dashboard-{Guid.NewGuid()}").Options);

    private readonly PetOwner _ann = new() { OwnerName = "Ann", Email = "a@x", ContactNumber = "1", Wallet = 750 };
    private readonly PetOwner _bob = new() { OwnerName = "Bob", Email = "b@x", ContactNumber = "2" };
    private readonly Pet _rex;
    private readonly Pet _tom;
    private readonly Vet _ali = new() { VetName = "Dr Ali", ContactNumber = "1" };
    private readonly Lab _lab = new() { LabName = "City Lab", ContactNumber = "1" };
    private readonly Lab _otherLab = new() { LabName = "Other Lab", ContactNumber = "2" };
    private readonly Store _store = new() { StoreName = "Pharmacy", ContactNumber = "1" };
    private readonly Store _otherStore = new() { StoreName = "Other", ContactNumber = "2" };

    public DashboardServiceTests()
    {
        _rex = new Pet { Name = "Rex", Species = "Dog", PetOwner = _ann };
        _tom = new Pet { Name = "Tom", Species = "Cat", PetOwner = _bob };
        _db.AddRange(_ann, _bob, _rex, _tom, _ali, _lab, _otherLab, _store, _otherStore);
        _db.SaveChanges();
    }

    public void Dispose() => _db.Dispose();

    private DashboardService As(ICurrentUser user) =>
        new(new DashboardQueries(_db), new UnitOfWork(_db), user, Karachi, new FixedClock(Now));

    private void Vet(Pet pet, DateTime utc, AppointmentStatus status = AppointmentStatus.Pending)
    {
        _db.VetAppointments.Add(new VetAppointment { Pet = pet, PetOwner = pet.PetOwner, Vet = _ali, AppointmentDateTime = utc, Status = status });
        _db.SaveChanges();
    }

    [Fact]
    public async Task Today_IsTheClinicsLocalDay_NotTheUtcDate()
    {
        Vet(_rex, new DateTime(2026, 1, 4, 20, 0, 0, DateTimeKind.Utc));  // 01:00 on the 5th in Karachi: today
        Vet(_rex, new DateTime(2026, 1, 5, 18, 30, 0, DateTimeKind.Utc)); // 23:30 on the 5th: today
        Vet(_tom, new DateTime(2026, 1, 5, 19, 0, 0, DateTimeKind.Utc));  // 00:00 on the 6th: tomorrow
        Vet(_tom, new DateTime(2025, 12, 29, 5, 0, 0, DateTimeKind.Utc)); // 7 local days ago: just outside "this week"

        var stats = (VetStatsDto)(await As(FakeCurrentUser.Vet(_ali.VetId)).GetStatsAsync()).Data!;

        stats.TodayAppointments.Should().Be(2);
        stats.WeekAppointments.Should().Be(2, "the week is the last 7 local days and ends tonight");
        stats.VetAppointments.Should().Be(4);
        stats.TotalPatients.Should().Be(2, "patients are pets, not owners");
    }

    [Fact]
    public async Task CountsPerPeriod_LeaveOutWhatWasCalledOff()
    {
        Vet(_rex, Now.UtcDateTime.AddHours(1), AppointmentStatus.Confirmed);
        Vet(_rex, Now.UtcDateTime.AddHours(-1), AppointmentStatus.NoShow);
        Vet(_tom, Now.UtcDateTime.AddHours(2), AppointmentStatus.Cancelled);
        Vet(_tom, Now.UtcDateTime.AddHours(3), AppointmentStatus.Rejected);
        _db.LabAppointments.AddRange(
            new LabAppointment { Pet = _rex, PetOwner = _ann, Lab = _lab, AppointmentDateTime = Now.UtcDateTime, Status = AppointmentStatus.Confirmed },
            new LabAppointment { Pet = _rex, PetOwner = _ann, Lab = _lab, AppointmentDateTime = Now.UtcDateTime, Status = AppointmentStatus.Cancelled });
        await _db.SaveChangesAsync();

        var stats = (await As(FakeCurrentUser.Admin()).GetAppointmentStatsAsync()).Data!;
        stats.VetAppointments.Should().BeEquivalentTo(new { Today = 2, ThisWeek = 2, ThisMonth = 2, Cancelled = 1, Rejected = 1 });
        stats.LabAppointments.Should().BeEquivalentTo(new { Today = 1, ThisWeek = 1, ThisMonth = 1 });
        ((VetStatsDto)(await As(FakeCurrentUser.Vet(_ali.VetId)).GetStatsAsync()).Data!).Should()
            .BeEquivalentTo(new { TodayAppointments = 2, WeekAppointments = 2, VetAppointments = 4 });
    }

    [Fact]
    public async Task Stats_ForLabTechniciansAndStoreManagers_CoverOnlyTheirLabOrStore()
    {
        var mine = new LabAppointment { Pet = _rex, PetOwner = _ann, Lab = _lab, Status = AppointmentStatus.Confirmed };
        mine.LabAppointmentTests.Add(new LabAppointmentTest { LabTestId = 1, Fee = 1 });
        mine.LabAppointmentTests.Add(new LabAppointmentTest { LabTestId = 2, Fee = 1, TestResult = "Normal" });
        var cancelled = new LabAppointment { Pet = _rex, PetOwner = _ann, Lab = _lab, Status = AppointmentStatus.Cancelled };
        cancelled.LabAppointmentTests.Add(new LabAppointmentTest { LabTestId = 1, Fee = 1 }); // never going to get a result
        var theirs = new LabAppointment { Pet = _tom, PetOwner = _bob, Lab = _otherLab, Status = AppointmentStatus.Confirmed };
        theirs.LabAppointmentTests.Add(new LabAppointmentTest { LabTestId = 1, Fee = 1 });
        _db.LabAppointments.AddRange(mine, cancelled, theirs);
        _db.MedicineOrders.AddRange(
            new MedicineOrder { PetOwner = _ann, Store = _store, Status = OrderStatus.Pending },
            new MedicineOrder { PetOwner = _ann, Store = _store, Status = OrderStatus.Delivered },
            new MedicineOrder { PetOwner = _bob, Store = _otherStore, Status = OrderStatus.Pending });
        await _db.SaveChangesAsync();

        (await As(FakeCurrentUser.LabTechnician(_lab.LabId)).GetStatsAsync()).Data.Should()
            .Be(new LabTechnicianStatsDto(LabAppointments: 2, PendingTests: 1, CompletedTests: 1));
        (await As(FakeCurrentUser.StoreManager(_store.StoreId)).GetStatsAsync()).Data.Should()
            .Be(new StoreManagerStatsDto(MedicineOrders: 2, PendingOrders: 1, Medicines: 0));

        (await As(FakeCurrentUser.LabTechnician(null)).GetStatsAsync()).ErrorType.Should().Be(ErrorType.Forbidden);
        (await As(FakeCurrentUser.StoreManager(null)).GetStatsAsync()).ErrorType.Should().Be(ErrorType.Forbidden);
    }

    [Fact]
    public async Task OwnerStats_CountTheirOwnRecords_AndOnlyUpcomingActiveAppointments()
    {
        Vet(_rex, Now.UtcDateTime.AddDays(1));
        Vet(_rex, Now.UtcDateTime.AddDays(2), AppointmentStatus.Cancelled);
        Vet(_rex, Now.UtcDateTime.AddDays(-1), AppointmentStatus.Completed);
        Vet(_tom, Now.UtcDateTime.AddDays(1));

        (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetStatsAsync()).Data.Should().Be(new PetOwnerStatsDto(
            Pets: 1, VetAppointments: 3, LabAppointments: 0, MedicineOrders: 0, UpcomingAppointments: 1, WalletBalance: 750));
    }

    [Fact]
    public async Task AppointmentStats_ScheduledMeansPendingOrConfirmed_AndAreScoped()
    {
        Vet(_rex, Now.UtcDateTime.AddDays(1));
        Vet(_rex, Now.UtcDateTime.AddDays(2), AppointmentStatus.Confirmed);
        Vet(_rex, Now.UtcDateTime.AddDays(-1), AppointmentStatus.Completed);
        Vet(_tom, Now.UtcDateTime.AddDays(1), AppointmentStatus.Cancelled);

        var admin = (await As(FakeCurrentUser.Admin()).GetAppointmentStatsAsync()).Data!.VetAppointments;
        admin.Should().BeEquivalentTo(new { Scheduled = 2, Completed = 1, Cancelled = 1 });

        (await As(FakeCurrentUser.Owner(_bob.PetOwnerId)).GetAppointmentStatsAsync()).Data!.VetAppointments
            .Should().BeEquivalentTo(new { Scheduled = 0, Cancelled = 1 });
        (await As(FakeCurrentUser.LabTechnician(_lab.LabId)).GetAppointmentStatsAsync()).Data!.VetAppointments
            .Should().Be(new AppointmentCountsDto(0, 0, 0, 0, 0, 0, 0, 0), "lab technicians don't see vet appointments");
        (await As(FakeCurrentUser.Unlinked(RoleNames.Vet)).GetAppointmentStatsAsync()).ErrorType.Should().Be(ErrorType.Forbidden);
    }

    [Fact]
    public async Task RevenueTrend_HasEveryLocalDay_InOrder_WithPaymentsOnTheirLocalDate()
    {
        _db.VetPayments.Add(new VetPayment { Amount = 1500, PaymentDateTime = new DateTime(2026, 1, 4, 20, 0, 0, DateTimeKind.Utc) }); // the 5th locally
        _db.LabPayments.Add(new LabPayment { Amount = 900, PaymentDateTime = new DateTime(2026, 1, 3, 12, 0, 0, DateTimeKind.Utc) });
        _db.StorePayments.Add(new StorePayment { Amount = 250, PaymentDateTime = new DateTime(2026, 1, 5, 4, 0, 0, DateTimeKind.Utc) });
        _db.VetPayments.Add(new VetPayment { Amount = 99, PaymentDateTime = new DateTime(2025, 12, 1, 0, 0, 0, DateTimeKind.Utc) }); // too old
        _db.LabPayments.Add(new LabPayment { Amount = 77, PaymentDateTime = new DateTime(2026, 1, 5, 4, 0, 0, DateTimeKind.Utc), RefundedAt = DateTime.UtcNow }); // refunded
        await _db.SaveChangesAsync();

        var trend = (await As(FakeCurrentUser.Admin()).GetRevenueTrendAsync(days: 3)).Data!;

        trend.Should().Equal(
            new RevenueDayDto(new DateOnly(2026, 1, 3), 0, 900, 0),
            new RevenueDayDto(new DateOnly(2026, 1, 4), 0, 0, 0),
            new RevenueDayDto(new DateOnly(2026, 1, 5), 1500, 0, 250));
        trend[^1].TotalRevenue.Should().Be(1750);
    }

    [Fact]
    public async Task PaymentStats_CoverWholeLocalDays_AndRejectBackwardsRanges()
    {
        _db.VetPayments.Add(new VetPayment { Amount = 1500, PaymentDateTime = new DateTime(2026, 1, 4, 20, 0, 0, DateTimeKind.Utc) }); // the 5th locally
        _db.VetPayments.Add(new VetPayment { Amount = 500, PaymentDateTime = new DateTime(2026, 1, 4, 18, 0, 0, DateTimeKind.Utc) });  // the 4th locally
        _db.StorePayments.Add(new StorePayment { Amount = 250, PaymentDateTime = new DateTime(2026, 1, 5, 4, 0, 0, DateTimeKind.Utc), RefundedAt = DateTime.UtcNow }); // refunded: not revenue
        await _db.SaveChangesAsync();

        var stats = (await As(FakeCurrentUser.Admin()).GetPaymentStatsAsync(new DateOnly(2026, 1, 5), new DateOnly(2026, 1, 5))).Data!;
        stats.Should().BeEquivalentTo(new { TotalRevenue = 1500m, VetRevenue = 1500m, TotalTransactions = 1 });
        stats.Period.Should().Be(new PeriodDto(new DateOnly(2026, 1, 5), new DateOnly(2026, 1, 5)));

        (await As(FakeCurrentUser.Admin()).GetPaymentStatsAsync(null, null)).Data!.Period
            .Should().Be(new PeriodDto(new DateOnly(2025, 12, 7), new DateOnly(2026, 1, 5)), "the default is the last 30 local days");
        (await As(FakeCurrentUser.Admin()).GetPaymentStatsAsync(new DateOnly(2026, 1, 5), new DateOnly(2026, 1, 1)))
            .ErrorType.Should().Be(ErrorType.Validation);
    }
}

public class ClinicTimeTests
{
    [Fact]
    public void ALocalDay_InUtcPlus5_StartsAt19UtcTheDayBefore()
    {
        var karachi = TimeZoneInfo.FindSystemTimeZoneById("Asia/Karachi");

        ClinicTime.DayRangeUtc(new DateOnly(2026, 1, 5), karachi).Should().Be((
            new DateTime(2026, 1, 4, 19, 0, 0, DateTimeKind.Utc), new DateTime(2026, 1, 5, 19, 0, 0, DateTimeKind.Utc)));
    }

    [Fact]
    public void Slots_EndInsideTheWindow_AndSkipTimesADstChangeRemoves()
    {
        var london = TimeZoneInfo.FindSystemTimeZoneById("Europe/London"); // clocks go 01:00 -> 02:00 on 29 March 2026
        var window = new VetAvailability
        {
            DayOfWeek = DayOfWeek.Sunday, StartTime = new TimeOnly(0, 30), EndTime = new TimeOnly(3, 15), SlotDurationMinutes = 30,
        };

        var slots = ClinicTime.VetSlots([window], new DateOnly(2026, 3, 29), london);

        // 00:30 (ends at the missing 01:00), 01:00 and 01:30 don't exist; 02:00, 02:30 do; 03:00-03:30 overruns 03:15.
        slots.Select(s => s.StartUtc).Should().Equal(
            new DateTime(2026, 3, 29, 1, 0, 0, DateTimeKind.Utc), new DateTime(2026, 3, 29, 1, 30, 0, DateTimeKind.Utc));
    }
}

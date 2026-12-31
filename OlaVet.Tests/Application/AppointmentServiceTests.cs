using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Appointment;
using OlaVet.Application.DTOs.Lab;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Implementations;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Repositories;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Application;

/// <summary>
/// Vet and lab appointment services against the in-memory database. The clinic is in Asia/Karachi (UTC+5,
/// no DST) and "now" is Monday 5 January 2026, 10:00 local (05:00 UTC).
/// </summary>
public sealed class AppointmentServiceTests : IDisposable
{
    private static readonly IOptions<ClinicSettings> Karachi = Options.Create(new ClinicSettings { TimeZone = "Asia/Karachi" });
    private static readonly DateTimeOffset Now = new(2026, 1, 5, 5, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Monday = new(2026, 1, 5);
    private static readonly DateOnly NextMonday = new(2026, 1, 12);

    private readonly OlaVetDbContext _db = new(new DbContextOptionsBuilder<OlaVetDbContext>()
        .UseInMemoryDatabase($"appointments-{Guid.NewGuid()}").Options);

    private readonly PetOwner _ann = new() { OwnerName = "Ann", Email = "a@x", ContactNumber = "1", Wallet = 5000 };
    private readonly PetOwner _bob = new() { OwnerName = "Bob", Email = "b@x", ContactNumber = "2" };
    private readonly Pet _rex;
    private readonly Pet _tom;
    private readonly Vet _ali = new() { VetName = "Dr Ali", ContactNumber = "1", Fee = 1500 };
    private readonly Vet _sara = new() { VetName = "Dr Sara", ContactNumber = "2", Fee = 2000 };
    private readonly Lab _lab = new() { LabName = "City Lab", ContactNumber = "1", Discount = 10 };
    private readonly Lab _otherLab = new() { LabName = "Other Lab", ContactNumber = "2" };
    private readonly LabTest _cbc = new() { LabTestName = "CBC", TestFee = 1000 };
    private readonly LabTest _thyroid = new() { LabTestName = "Thyroid", TestFee = 333.33m };
    private readonly LabTest _retired = new() { LabTestName = "Retired", TestFee = 50, IsActive = false };

    public AppointmentServiceTests()
    {
        _rex = new Pet { Name = "Rex", Species = "Dog", PetOwner = _ann };
        _tom = new Pet { Name = "Tom", Species = "Cat", PetOwner = _bob };

        // Dr Ali works Monday mornings, 09:00-12:00 local, in 30-minute slots.
        _ali.Availabilities.Add(new VetAvailability
        {
            DayOfWeek = DayOfWeek.Monday, StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(12, 0), SlotDurationMinutes = 30,
        });

        _db.AddRange(_ann, _bob, _rex, _tom, _ali, _sara, _lab, _otherLab, _cbc, _thyroid, _retired);
        _db.SaveChanges();
    }

    public void Dispose() => _db.Dispose();

    private VetAppointmentService Vets(ICurrentUser user, DateTimeOffset? now = null) =>
        new(new UnitOfWork(_db), user, Karachi, new FixedClock(now ?? Now), NullLogger<VetAppointmentService>.Instance);

    private LabAppointmentService Labs(ICurrentUser user, DateTimeOffset? now = null)
    {
        var clock = new FixedClock(now ?? Now);
        return new(new UnitOfWork(_db), user, Karachi, clock, TestFiles.Intake(user, clock), NullLogger<LabAppointmentService>.Instance);
    }

    /// <summary>A local Karachi wall-clock time as the instant a browser would send.</summary>
    private static DateTimeOffset Local(DateOnly date, int hour, int minute = 0) =>
        new(date.ToDateTime(new TimeOnly(hour, minute)), TimeSpan.FromHours(5));

    private VetAppointment Booked(Pet pet, Vet vet, DateTimeOffset at, AppointmentStatus status = AppointmentStatus.Pending)
    {
        var appointment = new VetAppointment
        {
            Pet = pet, PetOwner = pet.PetOwner, Vet = vet, AppointmentDateTime = at.UtcDateTime, Status = status,
        };
        _db.VetAppointments.Add(appointment);
        _db.SaveChanges();
        return appointment;
    }

    private CreateVetAppointmentDto Booking(Pet pet, Vet vet, DateTimeOffset at, int? ownerId = null) => new()
    {
        PetId = pet.PetId,
        PetOwnerId = ownerId ?? pet.PetOwnerId,
        VetId = vet.VetId,
        AppointmentDateTime = at,
        Reason = "  Vaccination  ",
    };

    // ------------------------------------------------------------------ slots and booking

    [Fact]
    public async Task Slots_AreTheVetsLocalHoursInUtc_WithPastAndBookedSlotsUnavailable()
    {
        Booked(_tom, _ali, Local(Monday, 11));
        Booked(_tom, _ali, Local(Monday, 11, 30), AppointmentStatus.Cancelled); // a cancelled booking frees its slot

        var slots = (await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetAvailableSlotsAsync(_ali.VetId, Monday)).Data!;

        slots.Select(s => s.StartTime).Should().Equal(
            Enumerable.Range(0, 6).Select(i => new DateTime(2026, 1, 5, 4, 0, 0, DateTimeKind.Utc).AddMinutes(30 * i)),
            "09:00-11:30 Karachi time is 04:00-06:30 UTC");
        slots.Should().AllSatisfy(s => (s.EndTime - s.StartTime).Should().Be(TimeSpan.FromMinutes(30)));
        slots.Where(s => s.IsAvailable).Select(s => s.StartTime.Hour * 100 + s.StartTime.Minute)
            .Should().Equal([530, 630], "09:00-10:00 local has passed and 11:00 is taken");
    }

    [Fact]
    public async Task Slots_OnADayTheVetDoesntWork_AreEmpty_AndAnUnknownVetIsNotFound()
    {
        var service = Vets(FakeCurrentUser.Owner(_ann.PetOwnerId));

        (await service.GetAvailableSlotsAsync(_ali.VetId, Monday.AddDays(1))).Data.Should().BeEmpty();
        (await service.GetAvailableSlotsAsync(999, Monday)).ErrorType.Should().Be(ErrorType.NotFound);
        (await service.GetAvailableSlotsAsync(_ali.VetId, default)).ErrorType.Should().Be(ErrorType.Validation);
    }

    [Fact]
    public async Task Booking_AFreeSlot_CreatesAPendingAppointment()
    {
        var result = await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(Booking(_rex, _ali, Local(NextMonday, 9, 30)));

        result.IsSuccess.Should().BeTrue(result.Error);
        result.Data.Should().BeEquivalentTo(new
        {
            AppointmentDateTime = new DateTime(2026, 1, 12, 4, 30, 0, DateTimeKind.Utc),
            Status = "Pending",
            AppointmentType = "Clinic",
            Reason = "Vaccination",
            PetName = "Rex",
            OwnerName = "Ann",
            VetName = "Dr Ali",
            Fee = 1500m,
            CreatedDate = Now.UtcDateTime,
        });
        (await _db.VetAppointments.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task Booking_IsRejected_WhenItBreaksAnyRule()
    {
        Booked(_tom, _ali, Local(NextMonday, 10));
        var service = Vets(FakeCurrentUser.Owner(_ann.PetOwnerId));

        (await service.CreateAsync(Booking(_rex, _ali, Local(NextMonday, 9), ownerId: _bob.PetOwnerId)))
            .ErrorType.Should().Be(ErrorType.Forbidden, "owners book only for themselves");
        (await service.CreateAsync(Booking(_tom, _ali, Local(NextMonday, 9), ownerId: _ann.PetOwnerId)))
            .ErrorType.Should().Be(ErrorType.Validation, "Tom isn't Ann's pet");
        (await service.CreateAsync(Booking(_rex, _ali, Local(Monday, 9))))
            .Error.Should().Contain("future");
        (await service.CreateAsync(Booking(_rex, _ali, Local(NextMonday, 13))))
            .Error.Should().Contain("no slot", "13:00 is outside the vet's hours");
        (await service.CreateAsync(Booking(_rex, _ali, Local(NextMonday, 9, 10))))
            .Error.Should().Contain("no slot", "09:10 isn't the start of a slot");
        (await service.CreateAsync(Booking(_rex, _ali, Local(NextMonday, 11, 30).AddDays(1))))
            .Error.Should().Contain("no slot", "the vet doesn't work on Tuesdays");
        (await service.CreateAsync(Booking(_rex, _sara, Local(NextMonday, 9))))
            .Error.Should().Contain("no slot", "Dr Sara has no hours at all");
        (await service.CreateAsync(Booking(_rex, _ali, Local(NextMonday, 10))))
            .ErrorType.Should().Be(ErrorType.Conflict, "the slot is taken");

        (await _db.VetAppointments.CountAsync()).Should().Be(1);
    }

    // ------------------------------------------------------------------ who sees what

    [Fact]
    public async Task VetAppointmentLists_AreScopedToTheCaller()
    {
        var annWithAli = Booked(_rex, _ali, Local(NextMonday, 9));
        var bobWithSara = Booked(_tom, _sara, Local(NextMonday, 10));

        (await Vets(FakeCurrentUser.Admin()).GetPagedAsync(new())).Data!.TotalCount.Should().Be(2);
        (await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetPagedAsync(new())).Data!.Items
            .Should().ContainSingle(a => a.VetAppointmentId == annWithAli.VetAppointmentId);
        (await Vets(FakeCurrentUser.Vet(_sara.VetId)).GetPagedAsync(new())).Data!.Items
            .Should().ContainSingle(a => a.VetAppointmentId == bobWithSara.VetAppointmentId);

        (await Vets(FakeCurrentUser.LabTechnician(_lab.LabId)).GetPagedAsync(new())).ErrorType.Should().Be(ErrorType.Forbidden);
        (await Vets(FakeCurrentUser.Unlinked(RoleNames.PetOwner)).GetPagedAsync(new())).ErrorType.Should().Be(ErrorType.Forbidden);

        (await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetByIdAsync(bobWithSara.VetAppointmentId))
            .ErrorType.Should().Be(ErrorType.NotFound, "someone else's appointment looks missing");
        (await Vets(FakeCurrentUser.Vet(_ali.VetId)).GetByIdAsync(bobWithSara.VetAppointmentId)).ErrorType.Should().Be(ErrorType.NotFound);
        (await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetByOwnerAsync(_bob.PetOwnerId)).ErrorType.Should().Be(ErrorType.Forbidden);
    }

    [Fact]
    public async Task Schedule_IsTheVetsLocalDay_AndOnlyForThatVetOrAnAdmin()
    {
        Booked(_rex, _ali, Local(NextMonday, 9));
        Booked(_tom, _ali, new DateTimeOffset(2026, 1, 12, 19, 30, 0, TimeSpan.Zero)); // 00:30 on the 13th in Karachi

        (await Vets(FakeCurrentUser.Vet(_ali.VetId)).GetScheduleAsync(_ali.VetId, NextMonday)).Data.Should().ContainSingle();
        (await Vets(FakeCurrentUser.Admin()).GetScheduleAsync(_ali.VetId, NextMonday.AddDays(1))).Data.Should().ContainSingle();

        (await Vets(FakeCurrentUser.Vet(_sara.VetId)).GetScheduleAsync(_ali.VetId, NextMonday)).ErrorType.Should().Be(ErrorType.Forbidden);
        (await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetScheduleAsync(_ali.VetId, NextMonday))
            .ErrorType.Should().Be(ErrorType.Forbidden, "a schedule lists other owners' pets");
    }

    [Fact]
    public async Task Upcoming_IsPendingOrConfirmed_FromNowOn()
    {
        Booked(_rex, _ali, Local(NextMonday, 9));
        Booked(_rex, _ali, Local(NextMonday, 10), AppointmentStatus.Confirmed);
        Booked(_rex, _ali, Local(NextMonday, 11), AppointmentStatus.Cancelled);
        Booked(_rex, _ali, Local(Monday, 9)); // earlier today
        Booked(_rex, _ali, Local(NextMonday.AddDays(14), 9)); // beyond the window

        var upcoming = (await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetUpcomingAsync(days: 8)).Data!;

        upcoming.Select(a => a.Status).Should().Equal("Pending", "Confirmed");
    }

    [Fact]
    public async Task EveryVisit_IsEitherUpcomingOrHistory()
    {
        // "Now" is 10:00 on Monday; the clinic's day began at 19:00 UTC on Sunday.
        var earlierToday = Booked(_rex, _ali, Local(Monday, 9), AppointmentStatus.Confirmed);
        var nextWeek = Booked(_rex, _ali, Local(NextMonday, 9));
        var justAfterMidnight = Booked(_tom, _ali, Local(Monday, 0, 15));
        var doneToday = Booked(_tom, _ali, Local(Monday, 9, 30), AppointmentStatus.Completed);
        var calledOff = Booked(_tom, _ali, Local(NextMonday, 10), AppointmentStatus.Cancelled);
        var neverClosed = Booked(_tom, _ali, Local(Monday.AddDays(-1), 23, 45), AppointmentStatus.Confirmed);

        async Task<IEnumerable<int>> List(AppointmentPeriod when) =>
            (await Vets(FakeCurrentUser.Admin()).GetPagedAsync(new() { When = when })).Data!.Items.Select(a => a.VetAppointmentId);

        (await List(AppointmentPeriod.Upcoming)).Should().Equal(
            [justAfterMidnight.VetAppointmentId, earlierToday.VetAppointmentId, nextWeek.VetAppointmentId],
            "today's visits stay until someone closes them, soonest first");
        (await List(AppointmentPeriod.History)).Should().Equal(
            calledOff.VetAppointmentId, doneToday.VetAppointmentId, neverClosed.VetAppointmentId);
        (await List(AppointmentPeriod.FromToday)).Should().Equal(
            [justAfterMidnight.VetAppointmentId, earlierToday.VetAppointmentId, doneToday.VetAppointmentId, nextWeek.VetAppointmentId],
            "an agenda has the whole day in it, without what was called off");
    }

    [Fact]
    public async Task ForAnOwner_AVisitIsHistory_AnHourAfterItBegan()
    {
        // "Now" is 10:00 on Monday.
        var over = Booked(_rex, _ali, Local(Monday, 8, 30), AppointmentStatus.Confirmed);
        var underWay = Booked(_rex, _ali, Local(Monday, 9, 30), AppointmentStatus.Confirmed);

        async Task<IEnumerable<int>> List(AppointmentPeriod when) =>
            (await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetPagedAsync(new() { When = when })).Data!.Items.Select(a => a.VetAppointmentId);

        (await List(AppointmentPeriod.Upcoming)).Should().Equal(underWay.VetAppointmentId);
        (await List(AppointmentPeriod.History)).Should().Equal(over.VetAppointmentId);
    }

    [Fact]
    public async Task VetAppointmentLists_CanBeNarrowed_ButNotWidened()
    {
        var pending = Booked(_rex, _ali, Local(NextMonday, 9));
        var confirmed = Booked(_tom, _ali, Local(NextMonday, 10), AppointmentStatus.Confirmed);
        var withSara = Booked(_tom, _sara, Local(NextMonday, 10));

        async Task<IEnumerable<int>> List(ICurrentUser user, VetAppointmentListQuery query) =>
            (await Vets(user).GetPagedAsync(query)).Data!.Items.Select(a => a.VetAppointmentId).Order();

        var admin = FakeCurrentUser.Admin();
        (await List(admin, new() { Status = AppointmentStatus.Confirmed })).Should().Equal(confirmed.VetAppointmentId);
        (await List(admin, new() { PetId = _tom.PetId })).Should().Equal(confirmed.VetAppointmentId, withSara.VetAppointmentId);
        (await List(admin, new() { VetId = _sara.VetId })).Should().Equal(withSara.VetAppointmentId);
        (await List(admin, new() { Search = " REX " })).Should().Equal([pending.VetAppointmentId], "by pet");
        (await List(admin, new() { Search = "bob" })).Should().Equal([confirmed.VetAppointmentId, withSara.VetAppointmentId], "by owner");
        (await List(admin, new() { Search = "sara" })).Should().Equal([withSara.VetAppointmentId], "by vet");

        var ann = FakeCurrentUser.Owner(_ann.PetOwnerId);
        (await List(ann, new() { PetId = _tom.PetId })).Should().BeEmpty("Tom is Bob's");
        (await List(ann, new() { Search = "bob" })).Should().BeEmpty();
        (await Vets(FakeCurrentUser.Vet(_ali.VetId)).GetPagedAsync(new() { VetId = _sara.VetId })).ErrorType.Should().Be(ErrorType.Forbidden);
    }

    [Fact]
    public async Task PetHistory_IsForTheOwnerAndTheVetsWhoTreatThePet()
    {
        Booked(_rex, _ali, Local(Monday, 9), AppointmentStatus.Completed);
        Booked(_rex, _ali, Local(NextMonday, 9));

        (await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetPetHistoryAsync(_rex.PetId)).Data!
            .Select(a => a.AppointmentDateTime).Should().BeInDescendingOrder();
        (await Vets(FakeCurrentUser.Vet(_ali.VetId)).GetPetHistoryAsync(_rex.PetId)).Data.Should().HaveCount(2);

        (await Vets(FakeCurrentUser.Vet(_sara.VetId)).GetPetHistoryAsync(_rex.PetId)).ErrorType.Should().Be(ErrorType.NotFound);
        (await Vets(FakeCurrentUser.Owner(_bob.PetOwnerId)).GetPetHistoryAsync(_rex.PetId)).ErrorType.Should().Be(ErrorType.NotFound);
    }

    // ------------------------------------------------------------------ lab appointments

    [Fact]
    public async Task LabBooking_FixesEachTestsDiscountedFee()
    {
        var result = await Labs(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(new CreateLabAppointmentDto
        {
            PetId = _rex.PetId, PetOwnerId = _ann.PetOwnerId, LabId = _lab.LabId,
            AppointmentDateTime = Local(NextMonday, 9), TestIds = [_cbc.LabTestId, _thyroid.LabTestId],
        });

        result.IsSuccess.Should().BeTrue(result.Error);
        result.Data!.Tests.Select(t => (t.TestName, t.Fee)).Should().Equal(("CBC", 900m), ("Thyroid", 300m)); // 333.33 less 10% = 299.997
        result.Data.TotalFee.Should().Be(1200);
        result.Data.LabName.Should().Be("City Lab");
        result.Data.Status.Should().Be("Pending");

        _cbc.TestFee = 5000; // a later price change...
        await _db.SaveChangesAsync();
        (await Labs(FakeCurrentUser.Admin()).GetByIdAsync(result.Data.LabAppointmentId)).Data!.TotalFee.Should().Be(1200, "...doesn't change the booking");
    }

    [Fact]
    public async Task ABooking_IsRefused_WhenItNoLongerCostsWhatTheOwnerAgreedTo()
    {
        var wallet = await AnnsWallet();
        var ann = FakeCurrentUser.Owner(_ann.PetOwnerId);
        var tests = new CreateLabAppointmentDto
        {
            PetId = _rex.PetId, PetOwnerId = _ann.PetOwnerId, LabId = _lab.LabId,
            AppointmentDateTime = Local(NextMonday, 9), TestIds = [_cbc.LabTestId], ExpectedTotal = 800,
        };
        var visit = Booking(_rex, _ali, Local(NextMonday, 9)) with { ExpectedTotal = _ali.Fee - 100 };

        (await Labs(ann).CreateAsync(tests)).Error.Should().Contain("from Rs 800 to Rs 900");
        (await Vets(ann).CreateAsync(visit)).ErrorType.Should().Be(ErrorType.Conflict);
        (await AnnsWallet()).Should().Be(wallet);

        (await Labs(ann).CreateAsync(tests with { ExpectedTotal = 900 })).IsSuccess.Should().BeTrue();
        (await Vets(ann).CreateAsync(visit with { ExpectedTotal = _ali.Fee })).IsSuccess.Should().BeTrue();
    }

    [Fact]
    public async Task LabBooking_WithAnUnknownOrRetiredTest_IsRejected()
    {
        foreach (var id in new[] { 999, _retired.LabTestId })
        {
            var result = await Labs(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(new CreateLabAppointmentDto
            {
                PetId = _rex.PetId, PetOwnerId = _ann.PetOwnerId, LabId = _lab.LabId,
                AppointmentDateTime = Local(NextMonday, 9), TestIds = [_cbc.LabTestId, id],
            });

            result.ErrorType.Should().Be(ErrorType.Validation);
            result.Error.Should().Contain(id.ToString());
        }

        (await _db.LabAppointments.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task LabAppointmentLists_AreScopedToTheLab_TheOwner_OrTheVetsPatients()
    {
        Booked(_rex, _ali, Local(Monday, 9), AppointmentStatus.Completed); // Rex is Dr Ali's patient
        var rexAtLab = new LabAppointment { Pet = _rex, PetOwner = _ann, Lab = _lab, AppointmentDateTime = Local(NextMonday, 9).UtcDateTime };
        var tomAtOther = new LabAppointment { Pet = _tom, PetOwner = _bob, Lab = _otherLab, AppointmentDateTime = Local(NextMonday, 9).UtcDateTime };
        _db.LabAppointments.AddRange(rexAtLab, tomAtOther);
        await _db.SaveChangesAsync();

        async Task<IEnumerable<int>> Visible(ICurrentUser user) =>
            (await Labs(user).GetPagedAsync(new())).Data!.Items.Select(a => a.LabAppointmentId);

        (await Visible(FakeCurrentUser.Admin())).Should().HaveCount(2);
        (await Visible(FakeCurrentUser.LabTechnician(_otherLab.LabId))).Should().Equal(tomAtOther.LabAppointmentId);
        (await Visible(FakeCurrentUser.Owner(_ann.PetOwnerId))).Should().Equal(rexAtLab.LabAppointmentId);
        (await Visible(FakeCurrentUser.Vet(_ali.VetId))).Should().Equal(rexAtLab.LabAppointmentId);
        (await Visible(FakeCurrentUser.Vet(_sara.VetId))).Should().BeEmpty();

        (await Labs(FakeCurrentUser.Vet(_sara.VetId)).GetByIdAsync(rexAtLab.LabAppointmentId)).ErrorType.Should().Be(ErrorType.NotFound);
        (await Labs(FakeCurrentUser.LabTechnician(null)).GetPagedAsync(new())).ErrorType.Should().Be(ErrorType.Forbidden);
        (await Labs(FakeCurrentUser.StoreManager(1)).GetUpcomingAsync(7)).ErrorType.Should().Be(ErrorType.Forbidden);
    }

    [Fact]
    public async Task LabAppointmentLists_SayWhichTests_AndTakeTheSameFilters()
    {
        LabAppointment AtLab(Pet pet, Lab lab, DateTimeOffset at, AppointmentStatus status, params LabTest[] tests) => new()
        {
            Pet = pet, PetOwner = pet.PetOwner, Lab = lab, AppointmentDateTime = at.UtcDateTime, Status = status,
            LabAppointmentTests = tests.Select(t => new LabAppointmentTest { LabTest = t, Fee = t.TestFee }).ToList(),
        };
        var rex = AtLab(_rex, _lab, Local(NextMonday, 9), AppointmentStatus.Pending, _cbc, _thyroid);
        var tom = AtLab(_tom, _otherLab, Local(Monday.AddDays(-7), 9), AppointmentStatus.Completed, _cbc);
        var today = AtLab(_tom, _lab, Local(Monday, 8), AppointmentStatus.Completed, _cbc);
        _db.LabAppointments.AddRange(rex, tom, today);
        await _db.SaveChangesAsync();

        async Task<IReadOnlyList<LabAppointmentSummaryDto>> List(AppointmentListQuery query) =>
            (await Labs(FakeCurrentUser.Admin()).GetPagedAsync(query)).Data!.Items.ToList();

        var upcoming = (await List(new() { When = AppointmentPeriod.Upcoming })).Should().ContainSingle().Subject;
        upcoming.LabAppointmentId.Should().Be(rex.LabAppointmentId);
        upcoming.Tests.Select(t => t.TestName).Should().Equal("CBC", "Thyroid");
        upcoming.TotalFee.Should().Be(1333.33m);

        (await List(new() { When = AppointmentPeriod.FromToday })).Select(a => a.LabAppointmentId)
            .Should().Equal(today.LabAppointmentId, rex.LabAppointmentId);
        (await List(new() { When = AppointmentPeriod.History })).Select(a => a.LabAppointmentId)
            .Should().Equal(today.LabAppointmentId, tom.LabAppointmentId);
        (await List(new() { Status = AppointmentStatus.Pending })).Should().ContainSingle(a => a.PetName == "Rex");
        (await List(new() { PetId = _rex.PetId })).Should().ContainSingle(a => a.PetName == "Rex");
        (await List(new() { Search = "other" })).Should().ContainSingle(a => a.LabName == "Other Lab");
    }

    [Fact]
    public async Task Appointments_SayWhichPetItIs_AndWhereToGo()
    {
        (_rex.Color, _ali.ClinicLocation, _lab.LabAddress) = ("Black and tan", "14-B Main Boulevard", "31 Link Road");
        var tests = new LabAppointment { Pet = _rex, PetOwner = _ann, Lab = _lab, AppointmentDateTime = Local(NextMonday, 9).UtcDateTime };
        _db.LabAppointments.Add(tests);
        await _db.SaveChangesAsync();

        (await BookRexWithAli(Local(NextMonday, 9))).Should().BeEquivalentTo(
            new { PetSpecies = "Dog", PetColor = "Black and tan", Location = "14-B Main Boulevard" });

        var expected = new { PetSpecies = "Dog", PetColor = "Black and tan", Location = "31 Link Road" };
        var labs = Labs(FakeCurrentUser.Admin());
        (await labs.GetPagedAsync(new())).Data!.Items.Should().ContainSingle().Which.Should().BeEquivalentTo(expected);
        (await labs.GetByIdAsync(tests.LabAppointmentId)).Data.Should().BeEquivalentTo(expected);
    }

    // ------------------------------------------------------------------ payment and workflow

    private static UpdateAppointmentStatusDto To(AppointmentStatus status, string? notes = null) => new() { Status = status, Notes = notes };

    private async Task<VetAppointmentDto> BookRexWithAli(DateTimeOffset at) =>
        (await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(Booking(_rex, _ali, at))).Data!;

    private async Task<decimal> AnnsWallet()
    {
        await _db.Entry(_ann).ReloadAsync();
        return _ann.Wallet;
    }

    [Fact]
    public async Task Booking_PaysTheFeeFromTheWallet_WithALedgerEntry()
    {
        var booked = await BookRexWithAli(Local(NextMonday, 9));

        booked.Payment.Should().BeEquivalentTo(new { Amount = 1500m, PaymentMethod = "Wallet", RefundedAt = (DateTime?)null });
        (await AnnsWallet()).Should().Be(3500);
        var entry = await _db.WalletTransactions.SingleAsync();
        entry.Should().BeEquivalentTo(new { Type = WalletTransactionType.Payment, Amount = -1500m, BalanceAfter = 3500m });
        entry.Reference.Should().Be("Vet visit: Rex with Dr Ali, 12 Jan 2026");
    }

    [Fact]
    public async Task Booking_WithoutEnoughInTheWallet_IsRefused_AndNothingIsCharged()
    {
        _ann.Wallet = 1000.5m;
        await _db.SaveChangesAsync();

        var result = await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(Booking(_rex, _ali, Local(NextMonday, 9)));

        result.ErrorType.Should().Be(ErrorType.Failure);
        result.Error.Should().Be("Your wallet balance (Rs 1,000.50) doesn't cover the fee (Rs 1,500).");
        (await _db.VetAppointments.CountAsync()).Should().Be(0);
        (await _db.WalletTransactions.CountAsync()).Should().Be(0);
        (await AnnsWallet()).Should().Be(1000.5m);
    }

    [Fact]
    public async Task TheVet_ConfirmsAndCompletes_AndOnlyOnceTheAppointmentHasStarted()
    {
        var id = (await BookRexWithAli(Local(NextMonday, 9))).VetAppointmentId;
        var ali = FakeCurrentUser.Vet(_ali.VetId);

        (await Vets(ali).ChangeStatusAsync(id, To(AppointmentStatus.Confirmed))).Data!.Status.Should().Be("Confirmed");
        (await Vets(ali).ChangeStatusAsync(id, To(AppointmentStatus.Completed)))
            .ErrorType.Should().Be(ErrorType.Validation, "it's next week");

        var afterwards = Local(NextMonday, 9, 30);
        var done = (await Vets(ali, afterwards).ChangeStatusAsync(id, To(AppointmentStatus.Completed, "Vaccinated"))).Data!;
        done.Status.Should().Be("Completed");
        done.CompletedDate.Should().Be(afterwards.UtcDateTime);
        done.Notes.Should().Be("Completed: Vaccinated");
        done.Payment!.RefundedAt.Should().BeNull("a completed appointment keeps its payment");
    }

    [Fact]
    public async Task OnlyTheVetOrAnAdmin_MovesAnAppointmentAlong()
    {
        var id = (await BookRexWithAli(Local(NextMonday, 9))).VetAppointmentId;

        (await Vets(FakeCurrentUser.Owner(_ann.PetOwnerId)).ChangeStatusAsync(id, To(AppointmentStatus.Confirmed)))
            .ErrorType.Should().Be(ErrorType.Forbidden);
        (await Vets(FakeCurrentUser.Vet(_sara.VetId)).ChangeStatusAsync(id, To(AppointmentStatus.Confirmed)))
            .ErrorType.Should().Be(ErrorType.NotFound, "another vet can't even see it");
        (await Vets(FakeCurrentUser.Owner(_bob.PetOwnerId)).ChangeStatusAsync(id, To(AppointmentStatus.Cancelled)))
            .ErrorType.Should().Be(ErrorType.NotFound);
        (await Vets(FakeCurrentUser.Admin()).ChangeStatusAsync(id, To(AppointmentStatus.Confirmed))).IsSuccess.Should().BeTrue();
    }

    [Fact]
    public async Task Rejecting_RefundsTheFee_Once()
    {
        var id = (await BookRexWithAli(Local(NextMonday, 9))).VetAppointmentId;
        var ali = Vets(FakeCurrentUser.Vet(_ali.VetId));

        var rejected = (await ali.ChangeStatusAsync(id, To(AppointmentStatus.Rejected, "On leave that week"))).Data!;
        (await ali.ChangeStatusAsync(id, To(AppointmentStatus.Rejected))).IsSuccess.Should().BeTrue("repeating the status is harmless");

        rejected.Payment!.RefundedAt.Should().Be(Now.UtcDateTime);
        rejected.Notes.Should().Be("Declined: On leave that week");
        (await ali.ChangeStatusAsync(id, To(AppointmentStatus.Confirmed))).Error.Should().Be("This visit has already been declined.");
        (await AnnsWallet()).Should().Be(5000);
        (await _db.WalletTransactions.OrderBy(t => t.WalletTransactionId).Select(t => t.Reference).ToListAsync())
            .Should().Equal("Vet visit: Rex with Dr Ali, 12 Jan 2026", "Vet visit refunded: Rex with Dr Ali, 12 Jan 2026");
    }

    [Fact]
    public async Task TheOwner_CanCancelUntilTheAppointmentStarts_AndIsRefunded()
    {
        var soon = (await BookRexWithAli(Local(NextMonday, 9))).VetAppointmentId;
        var later = (await BookRexWithAli(Local(NextMonday, 10))).VetAppointmentId;
        var ann = FakeCurrentUser.Owner(_ann.PetOwnerId);
        var duringTheFirst = Local(NextMonday, 9, 10);

        (await Vets(ann, duringTheFirst).ChangeStatusAsync(soon, To(AppointmentStatus.Cancelled)))
            .ErrorType.Should().Be(ErrorType.Validation, "it has started");
        (await Vets(ann, duringTheFirst).ChangeStatusAsync(later, To(AppointmentStatus.Cancelled))).Data!.Status.Should().Be("Cancelled");
        (await Vets(FakeCurrentUser.Vet(_ali.VetId), duringTheFirst).ChangeStatusAsync(soon, To(AppointmentStatus.Cancelled)))
            .IsSuccess.Should().BeTrue("the vet can still cancel");

        (await AnnsWallet()).Should().Be(5000);
    }

    [Fact]
    public async Task ANoShow_KeepsThePayment_AndFinishedAppointmentsDontChange()
    {
        var id = (await BookRexWithAli(Local(NextMonday, 9))).VetAppointmentId;
        var ali = FakeCurrentUser.Vet(_ali.VetId);
        await Vets(ali).ChangeStatusAsync(id, To(AppointmentStatus.Confirmed));

        (await Vets(ali, Local(NextMonday, 10)).ChangeStatusAsync(id, To(AppointmentStatus.NoShow))).Data!.Payment!.RefundedAt.Should().BeNull();
        (await Vets(ali, Local(NextMonday, 10)).ChangeStatusAsync(id, To(AppointmentStatus.Cancelled)))
            .ErrorType.Should().Be(ErrorType.Conflict);
        (await Vets(ali).ChangeStatusAsync(id, To(AppointmentStatus.Pending))).ErrorType.Should().Be(ErrorType.Conflict);
        (await AnnsWallet()).Should().Be(3500);
    }

    [Fact]
    public async Task LabAppointments_AreRunByTheirLabsTechnicians_AndRefundedWhenCancelled()
    {
        Booked(_rex, _ali, Local(Monday, 9), AppointmentStatus.Completed); // makes Rex Dr Ali's patient
        var booked = (await Labs(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(new CreateLabAppointmentDto
        {
            PetId = _rex.PetId, PetOwnerId = _ann.PetOwnerId, LabId = _lab.LabId,
            AppointmentDateTime = Local(NextMonday, 9), TestIds = [_cbc.LabTestId],
        })).Data!;
        booked.Payment!.Amount.Should().Be(900);
        (await AnnsWallet()).Should().Be(4100);

        (await Labs(FakeCurrentUser.LabTechnician(_otherLab.LabId)).ChangeStatusAsync(booked.LabAppointmentId, To(AppointmentStatus.Confirmed)))
            .ErrorType.Should().Be(ErrorType.NotFound);
        (await Labs(FakeCurrentUser.Vet(_ali.VetId)).ChangeStatusAsync(booked.LabAppointmentId, To(AppointmentStatus.Confirmed)))
            .ErrorType.Should().Be(ErrorType.Forbidden, "the vet can see their patient's lab work but doesn't run the lab");

        var technician = FakeCurrentUser.LabTechnician(_lab.LabId);
        (await Labs(technician).ChangeStatusAsync(booked.LabAppointmentId, To(AppointmentStatus.Confirmed))).IsSuccess.Should().BeTrue();
        (await Labs(technician).ChangeStatusAsync(booked.LabAppointmentId, To(AppointmentStatus.Cancelled, "Reagent shortage")))
            .Data!.Payment!.RefundedAt.Should().NotBeNull();
        (await AnnsWallet()).Should().Be(5000);
        (await _db.WalletTransactions.OrderBy(t => t.WalletTransactionId).Select(t => t.Reference).ToListAsync())
            .Should().Equal($"Lab tests: Rex at {_lab.LabName}", $"Lab tests refunded: Rex at {_lab.LabName}");
    }

    // ------------------------------------------------------------------ lab results

    private async Task<LabAppointmentDto> ConfirmedLabBooking()
    {
        var booked = (await Labs(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(new CreateLabAppointmentDto
        {
            PetId = _rex.PetId, PetOwnerId = _ann.PetOwnerId, LabId = _lab.LabId,
            AppointmentDateTime = Local(NextMonday, 9), TestIds = [_cbc.LabTestId, _thyroid.LabTestId],
        })).Data!;
        return (await Labs(FakeCurrentUser.LabTechnician(_lab.LabId)).ChangeStatusAsync(booked.LabAppointmentId, To(AppointmentStatus.Confirmed))).Data!;
    }

    private static RecordLabResultDto Result(string text) => new() { TestResult = text };

    [Fact]
    public async Task TheLab_RecordsResults_AndCompletesOnlyWhenAllAreIn()
    {
        var booked = await ConfirmedLabBooking();
        var technician = FakeCurrentUser.LabTechnician(_lab.LabId);
        var afterwards = Local(NextMonday, 11);
        var (cbc, thyroid) = (booked.Tests[0].LabAppointmentTestId, booked.Tests[1].LabAppointmentTestId);

        (await Labs(technician).RecordResultAsync(booked.LabAppointmentId, cbc, Result("Too early")))
            .ErrorType.Should().Be(ErrorType.Validation, "the visit is next week");
        var withOne = (await Labs(technician, afterwards).RecordResultAsync(booked.LabAppointmentId, cbc, Result("  Normal  "))).Data!;
        withOne.Tests[0].Should().BeEquivalentTo(new { TestResult = "Normal", ResultDate = afterwards.UtcDateTime });
        (await Labs(technician, afterwards).ChangeStatusAsync(booked.LabAppointmentId, To(AppointmentStatus.Completed)))
            .Error.Should().Contain("every test's result");

        await Labs(technician, afterwards).RecordResultAsync(booked.LabAppointmentId, thyroid, Result("T4 slightly low"));
        (await Labs(technician, afterwards).ChangeStatusAsync(booked.LabAppointmentId, To(AppointmentStatus.Completed))).Data!.Status
            .Should().Be("Completed");
        (await Labs(technician, afterwards).RecordResultAsync(booked.LabAppointmentId, thyroid, Result("T4 normal on re-run")))
            .IsSuccess.Should().BeTrue("a completed appointment's results can still be corrected");

        var seenByOwner = (await Labs(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetByIdAsync(booked.LabAppointmentId)).Data!;
        seenByOwner.Tests.Select(t => t.TestResult).Should().Equal("Normal", "T4 normal on re-run");
    }

    [Fact]
    public async Task OnlyTheLab_RecordsResults_AndOnlyForAConfirmedBooking()
    {
        Booked(_rex, _ali, Local(Monday, 9), AppointmentStatus.Completed); // Rex is Dr Ali's patient: Ali can see the lab work
        var booked = await ConfirmedLabBooking();
        var testId = booked.Tests[0].LabAppointmentTestId;

        (await Labs(FakeCurrentUser.Vet(_ali.VetId)).RecordResultAsync(booked.LabAppointmentId, testId, Result("x")))
            .ErrorType.Should().Be(ErrorType.Forbidden);
        (await Labs(FakeCurrentUser.Owner(_ann.PetOwnerId)).RecordResultAsync(booked.LabAppointmentId, testId, Result("x")))
            .ErrorType.Should().Be(ErrorType.Forbidden);
        (await Labs(FakeCurrentUser.LabTechnician(_otherLab.LabId)).RecordResultAsync(booked.LabAppointmentId, testId, Result("x")))
            .ErrorType.Should().Be(ErrorType.NotFound);
        (await Labs(FakeCurrentUser.LabTechnician(_lab.LabId)).RecordResultAsync(booked.LabAppointmentId, 99999, Result("x")))
            .ErrorType.Should().Be(ErrorType.NotFound, "the test isn't part of this appointment");

        await Labs(FakeCurrentUser.LabTechnician(_lab.LabId)).ChangeStatusAsync(booked.LabAppointmentId, To(AppointmentStatus.Cancelled));
        (await Labs(FakeCurrentUser.LabTechnician(_lab.LabId)).RecordResultAsync(booked.LabAppointmentId, testId, Result("x")))
            .ErrorType.Should().Be(ErrorType.Conflict, "the appointment was cancelled");
    }

    [Fact]
    public async Task TheLabsReportFile_CountsAsATestsResult_AndAnyoneWhoCanSeeTheAppointmentCanDownloadIt()
    {
        var booked = await ConfirmedLabBooking();
        var lab = Labs(FakeCurrentUser.LabTechnician(_lab.LabId), Local(NextMonday, 11));
        var (id, cbc, thyroid) = (booked.LabAppointmentId, booked.Tests[0].LabAppointmentTestId, booked.Tests[1].LabAppointmentTestId);

        (await Labs(FakeCurrentUser.LabTechnician(_lab.LabId)).SetResultFileAsync(id, cbc, TestFiles.Upload(TestFiles.Pdf())))
            .ErrorType.Should().Be(ErrorType.Validation, "the visit is next week");
        (await Labs(FakeCurrentUser.Owner(_ann.PetOwnerId), Local(NextMonday, 11)).SetResultFileAsync(id, cbc, TestFiles.Upload(TestFiles.Pdf())))
            .ErrorType.Should().Be(ErrorType.Forbidden);

        var withFile = (await lab.SetResultFileAsync(id, cbc, TestFiles.Upload(TestFiles.Pdf("cbc"), "cbc.pdf"))).Data!;
        withFile.Tests[0].ResultFile.Should().BeEquivalentTo(new { FileName = "cbc.pdf", ContentType = "application/pdf" });
        await lab.RecordResultAsync(id, thyroid, Result("Normal"));
        (await lab.ChangeStatusAsync(id, To(AppointmentStatus.Completed))).IsSuccess.Should().BeTrue("the CBC's file is its result");

        (await Labs(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetResultFileAsync(id, cbc)).Data!.Content.Should().Equal(TestFiles.Pdf("cbc"));
        (await Labs(FakeCurrentUser.Owner(_bob.PetOwnerId)).GetResultFileAsync(id, cbc)).ErrorType.Should().Be(ErrorType.NotFound);
        (await Labs(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetResultFileAsync(id, thyroid)).ErrorType.Should().Be(ErrorType.NotFound, "no file for that test");

        (await lab.RemoveResultFileAsync(id, cbc)).ErrorType.Should().Be(ErrorType.Conflict, "it's the CBC's only result");
        await lab.SetResultFileAsync(id, cbc, TestFiles.Upload(TestFiles.Png(), "cbc.png"));
        _db.StoredFiles.Should().ContainSingle().Which.ContentType.Should().Be("image/png", "the replaced file is deleted");
    }
}

using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Vet;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Implementations;
using OlaVet.Application.Validators;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Repositories;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Application;

/// <summary>Vets, labs and stores: ratings, visibility and local-time rules.</summary>
public sealed class ProviderServiceTests : IDisposable
{
    private static readonly IOptions<ClinicSettings> Karachi = Options.Create(new ClinicSettings { TimeZone = "Asia/Karachi" }); // UTC+5

    private readonly OlaVetDbContext _db = new(new DbContextOptionsBuilder<OlaVetDbContext>()
        .UseInMemoryDatabase($"providers-{Guid.NewGuid()}").Options);

    public void Dispose() => _db.Dispose();

    private VetService Vets(ICurrentUser user) => new(new UnitOfWork(_db), user, Karachi, NullLogger<VetService>.Instance);
    private LabService Labs(ICurrentUser user) => new(new UnitOfWork(_db), user);
    private StoreService Stores(DateTimeOffset now) =>
        new(new UnitOfWork(_db), FakeCurrentUser.Admin(), Karachi, new FixedClock(now), NullLogger<StoreService>.Instance);

    private Vet AddVet(string name, params int[] ratings)
    {
        var vet = new Vet { VetName = name, ContactNumber = "1", Fee = 1000 };
        _db.Vets.Add(vet);
        _db.SaveChanges();
        foreach (var rating in ratings)
        {
            _db.VetReviews.Add(new VetReview { VetId = vet.VetId, PetOwnerId = 1, VetAppointmentId = 1, Rating = rating });
        }

        _db.SaveChanges();
        return vet;
    }

    // ------------------------------------------------------------------ vets

    [Fact]
    public async Task VetLists_IncludeEachVetsRating()
    {
        AddVet("Dr. A", 5, 4);
        AddVet("Dr. B");

        var page = (await Vets(FakeCurrentUser.Owner(1)).GetPagedAsync(1, 10)).Data!;

        page.Items.Single(v => v.VetName == "Dr. A").Should().BeEquivalentTo(new { AverageRating = 4.5, ReviewCount = 2 });
        page.Items.Single(v => v.VetName == "Dr. B").ReviewCount.Should().Be(0);
    }

    [Fact]
    public async Task TopRated_KeepsTheRankingOrder()
    {
        AddVet("Okay", 3);
        AddVet("Best", 5, 5);
        AddVet("Good", 4);

        var top = (await Vets(FakeCurrentUser.Owner(1)).GetTopRatedAsync(3)).Data!;

        top.Select(v => v.VetName).Should().Equal("Best", "Good", "Okay");
    }

    [Fact]
    public async Task AVet_CanEditOnlyTheirOwnProfile()
    {
        var mine = AddVet("Dr. Me");
        var theirs = AddVet("Dr. Other");
        var update = new UpdateVetDto { VetName = "Renamed", ContactNumber = "2", Fee = 1500, ClinicLocation = "Gulberg" };

        (await Vets(FakeCurrentUser.Vet(mine.VetId)).UpdateAsync(theirs.VetId, update)).ErrorType.Should().Be(ErrorType.Forbidden);

        var result = await Vets(FakeCurrentUser.Vet(mine.VetId)).UpdateAsync(mine.VetId, update);
        result.Data!.Should().BeEquivalentTo(new { VetName = "Renamed", ClinicLocation = "Gulberg", Fee = 1500m });
    }

    [Fact]
    public async Task DuplicateLicense_IsAConflict()
    {
        var admin = Vets(FakeCurrentUser.Admin());
        await admin.CreateAsync(new CreateVetDto { VetName = "A", ContactNumber = "1", LicenseNumber = "PVMC-1" });

        var second = await admin.CreateAsync(new CreateVetDto { VetName = "B", ContactNumber = "2", LicenseNumber = "PVMC-1" });

        second.ErrorType.Should().Be(ErrorType.Conflict);
    }

    [Fact]
    public async Task RatingDistribution_CountsEachStar_AndAverages()
    {
        var vet = AddVet("Dr. A", 5, 5, 4, 1);

        var d = (await Vets(FakeCurrentUser.Owner(1)).GetRatingDistributionAsync(vet.VetId)).Data!;

        d.Should().BeEquivalentTo(new { FiveStars = 2, FourStars = 1, ThreeStars = 0, TwoStars = 0, OneStar = 1, TotalReviews = 4, AverageRating = 3.75 });
    }

    [Theory]
    [InlineData("2026-01-05T05:00:00Z", true)]  // Monday 10:00 in Karachi: inside 09:00-17:00
    [InlineData("2026-01-05T13:00:00Z", false)] // Monday 18:00 in Karachi: after hours (13:00 UTC would look "open")
    public async Task Availability_IsCheckedInTheClinicsTimeZone(string instant, bool available)
    {
        var vet = AddVet("Dr. Hours");
        _db.VetAvailabilities.Add(new VetAvailability { VetId = vet.VetId, DayOfWeek = DayOfWeek.Monday, StartTime = new(9, 0), EndTime = new(17, 0) });
        await _db.SaveChangesAsync();

        var vets = (await Vets(FakeCurrentUser.Owner(1)).GetAvailableAsync(DateTimeOffset.Parse(instant))).Data!;

        vets.Any(v => v.VetId == vet.VetId).Should().Be(available);
    }

    [Fact]
    public async Task VetDetails_ReturnsQualificationsServicesAndScheduleByName()
    {
        var vet = AddVet("Dr. Detail");
        _db.EducationQualifications.Add(new EducationQualification { VetId = vet.VetId, QualificationName = "DVM", Institute = "UVAS", YearOfDegree = 2015 });
        _db.Services.Add(new Service { VetId = vet.VetId, ServiceType = "Vaccination", ServiceFee = 500 });
        _db.VetAvailabilities.Add(new VetAvailability { VetId = vet.VetId, DayOfWeek = DayOfWeek.Monday, StartTime = new(9, 0), EndTime = new(17, 0) });
        await _db.SaveChangesAsync();

        var details = (await Vets(FakeCurrentUser.Owner(1)).GetDetailsAsync(vet.VetId)).Data!;

        details.Qualifications.Single().Should().BeEquivalentTo(new { QualificationName = "DVM", Institute = "UVAS", YearOfDegree = 2015 });
        details.Services.Single().ServiceType.Should().Be("Vaccination");
        details.Availability.Single().Should().BeEquivalentTo(new { DayOfWeek = "Monday", StartTime = "09:00", EndTime = "17:00" });
    }

    // ------------------------------------------------------------------ labs

    [Fact]
    public async Task LabAppointments_AreVisibleOnlyToThoseEntitledToThem()
    {
        var lab = new Lab { LabName = "Central", ContactNumber = "1" };
        var otherLab = new Lab { LabName = "Other", ContactNumber = "2" };
        var ann = new PetOwner { OwnerName = "Ann", Email = "a@x", ContactNumber = "1" };
        var bob = new PetOwner { OwnerName = "Bob", Email = "b@x", ContactNumber = "2" };
        _db.AddRange(lab, otherLab, ann, bob);
        _db.AddRange(
            new LabAppointment { Lab = lab, PetOwner = ann, Pet = new Pet { Name = "Rex", Species = "Dog", PetOwner = ann } },
            new LabAppointment { Lab = lab, PetOwner = bob, Pet = new Pet { Name = "Tom", Species = "Cat", PetOwner = bob } });
        await _db.SaveChangesAsync();

        async Task<string?[]> SeenBy(ICurrentUser user) =>
            (await Labs(user).GetDetailsAsync(lab.LabId)).Data!.Appointments.Select(a => a.OwnerName).OrderBy(n => n).ToArray();

        (await SeenBy(FakeCurrentUser.Admin())).Should().Equal("Ann", "Bob");
        (await SeenBy(FakeCurrentUser.LabTechnician(lab.LabId))).Should().Equal("Ann", "Bob");
        (await SeenBy(FakeCurrentUser.Owner(ann.PetOwnerId))).Should().Equal("Ann");
        (await SeenBy(FakeCurrentUser.LabTechnician(otherLab.LabId))).Should().BeEmpty();
        (await SeenBy(FakeCurrentUser.Vet())).Should().BeEmpty();
    }

    // ------------------------------------------------------------------ stores

    [Theory]
    [InlineData("2026-01-05T15:30:00Z", true)]  // 20:30 in Karachi: open until 21:00
    [InlineData("2026-01-05T17:00:00Z", false)] // 22:00 in Karachi: closed (17:00 UTC would look "open")
    public async Task OpenNow_UsesLocalOpeningHours(string instant, bool open)
    {
        _db.Stores.Add(new Store { StoreName = "Pharmacy", ContactNumber = "1", OpeningTime = new(9, 0), ClosingTime = new(21, 0) });
        await _db.SaveChangesAsync();

        var stores = (await Stores(DateTimeOffset.Parse(instant)).GetOpenNowAsync()).Data!;

        stores.Any().Should().Be(open);
    }

    // ------------------------------------------------------------------ vet hours and the lab-test catalogue

    private static AvailabilityWindowDto Window(DayOfWeek day, int from, int to, int minutes = 30) =>
        new() { DayOfWeek = day, StartTime = new TimeOnly(from, 0), EndTime = new TimeOnly(to, 0), SlotDurationMinutes = minutes };

    [Fact]
    public async Task AVet_ReplacesTheirOwnHours_InPlace()
    {
        var vet = AddVet("Dr. A");
        vet.Availabilities.Add(new VetAvailability { DayOfWeek = DayOfWeek.Monday, StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(12, 0) });
        vet.Availabilities.Add(new VetAvailability { DayOfWeek = DayOfWeek.Friday, StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(12, 0) });
        await _db.SaveChangesAsync();
        var mondayId = vet.Availabilities.Single(a => a.DayOfWeek == DayOfWeek.Monday).AvailabilityId;

        var hours = (await Vets(FakeCurrentUser.Vet(vet.VetId)).ReplaceAvailabilityAsync(vet.VetId, new ReplaceAvailabilityDto
        {
            Windows = [Window(DayOfWeek.Monday, 9, 17, 20), Window(DayOfWeek.Wednesday, 14, 18)],
        })).Data!;

        hours.Select(h => (h.DayOfWeek, h.StartTime, h.EndTime, h.SlotDurationMinutes))
            .Should().Equal(("Monday", "09:00", "17:00", 20), ("Wednesday", "14:00", "18:00", 30));
        (await _db.VetAvailabilities.Where(a => a.VetId == vet.VetId).Select(a => a.AvailabilityId).ToListAsync())
            .Should().Contain(mondayId, "Monday's row was updated, not replaced").And.HaveCount(2, "Friday is gone");
    }

    [Fact]
    public async Task OnlyTheVetOrAnAdmin_ChangesTheHours()
    {
        var a = AddVet("Dr. A");
        var b = AddVet("Dr. B");
        var monday = new ReplaceAvailabilityDto { Windows = [Window(DayOfWeek.Monday, 9, 12)] };

        (await Vets(FakeCurrentUser.Vet(b.VetId)).ReplaceAvailabilityAsync(a.VetId, monday)).ErrorType.Should().Be(ErrorType.Forbidden);
        (await Vets(FakeCurrentUser.Owner(1)).ReplaceAvailabilityAsync(a.VetId, monday)).ErrorType.Should().Be(ErrorType.Forbidden);
        (await Vets(FakeCurrentUser.Admin()).ReplaceAvailabilityAsync(a.VetId, monday)).Data.Should().ContainSingle();
    }

    [Theory]
    [InlineData(9, 12, 13, 15, true)]   // separate windows
    [InlineData(9, 12, 12, 15, true)]   // back to back
    [InlineData(9, 12, 11, 15, false)]  // overlapping
    [InlineData(9, 12, 9, 12, false)]   // the same window twice
    public void Hours_MayNotOverlapOnADay(int from1, int to1, int from2, int to2, bool valid)
    {
        var dto = new ReplaceAvailabilityDto { Windows = [Window(DayOfWeek.Monday, from1, to1), Window(DayOfWeek.Monday, from2, to2)] };

        new ReplaceAvailabilityValidator().Validate(dto).IsValid.Should().Be(valid);
    }

    [Fact]
    public void AWindow_MustFitASlot_AndEndAfterItStarts()
    {
        var validator = new ReplaceAvailabilityValidator();

        validator.Validate(new ReplaceAvailabilityDto { Windows = [Window(DayOfWeek.Monday, 12, 9)] }).IsValid.Should().BeFalse();
        validator.Validate(new ReplaceAvailabilityDto { Windows = [Window(DayOfWeek.Monday, 9, 10, 90)] }).IsValid.Should().BeFalse();
        validator.Validate(new ReplaceAvailabilityDto { Windows = [Window(DayOfWeek.Monday, 9, 10, 5)] }).IsValid.Should().BeFalse();
        validator.Validate(new ReplaceAvailabilityDto { Windows = [] }).IsValid.Should().BeTrue("a vet may take a break from bookings");
    }

    [Fact]
    public async Task TheTestCatalogue_ShowsEachLabsDiscountedPrice()
    {
        var lab = new Lab { LabName = "City Lab", ContactNumber = "1", Discount = 20 };
        _db.Labs.Add(lab);
        _db.LabTests.AddRange(
            new LabTest { LabTestName = "Urinalysis", TestFee = 800 },
            new LabTest { LabTestName = "CBC", TestFee = 1000 },
            new LabTest { LabTestName = "Retired", TestFee = 1, IsActive = false });
        await _db.SaveChangesAsync();

        var atList = (await Labs(FakeCurrentUser.Owner(1)).GetTestsAsync(labId: null)).Data!;
        atList.Select(t => (t.LabTestName, t.Price)).Should().Equal(("CBC", 1000m), ("Urinalysis", 800m));

        var atLab = (await Labs(FakeCurrentUser.Owner(1)).GetTestsAsync(lab.LabId)).Data!;
        atLab.Select(t => (t.ListPrice, t.Price)).Should().Equal((1000m, 800m), (800m, 640m));
        (await Labs(FakeCurrentUser.Owner(1)).GetTestsAsync(999)).ErrorType.Should().Be(ErrorType.NotFound);
    }
}

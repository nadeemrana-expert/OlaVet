using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Lab;
using OlaVet.Application.DTOs.Store;
using OlaVet.Application.DTOs.Vet;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Implementations;
using OlaVet.Application.Validators;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;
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

    private VetService Vets(ICurrentUser user, DateTimeOffset? now = null) =>
        new(new UnitOfWork(_db), user, Karachi, new FixedClock(now ?? DateTimeOffset.UtcNow), NullLogger<VetService>.Instance);
    private LabService Labs(ICurrentUser user) => 
        new(new UnitOfWork(_db), user, Karachi, new FixedClock(DateTimeOffset.UtcNow), NullLogger<LabService>.Instance);
    private StoreService Stores(DateTimeOffset now, ICurrentUser? user = null) =>
        new(new UnitOfWork(_db), user ?? FakeCurrentUser.Admin(), Karachi, new FixedClock(now), NullLogger<StoreService>.Instance);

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

        var page = (await Vets(FakeCurrentUser.Owner(1)).GetPagedAsync(new())).Data!;

        page.Items.Single(v => v.VetName == "Dr. A").Should().BeEquivalentTo(new { AverageRating = 4.5, ReviewCount = 2 });
        page.Items.Single(v => v.VetName == "Dr. B").ReviewCount.Should().Be(0);
    }

    [Fact]
    public async Task VetLists_CanBeSearched_FilteredAndSorted()
    {
        var zara = AddVet("Dr. Zara", 3);
        var ali = AddVet("Dr. Ali", 5);
        var omar = AddVet("Dr. Omar");
        (zara.Specialization, zara.Fee, zara.YearsOfExperience, zara.ClinicLocation) = ("Dentistry", 900, 20, "Gulberg");
        (ali.Specialization, ali.Fee, ali.YearsOfExperience, ali.ClinicLocation) = ("Surgery", 3000, 5, "Model Town");
        (omar.Specialization, omar.Fee, omar.ClinicLocation) = ("Surgery", 1500, "DHA");
        await _db.SaveChangesAsync();

        async Task<IEnumerable<string>> List(VetListQuery query) =>
            (await Vets(FakeCurrentUser.Owner(1)).GetPagedAsync(query)).Data!.Items.Select(v => v.VetName);

        (await List(new())).Should().Equal("Dr. Ali", "Dr. Omar", "Dr. Zara");
        (await List(new() { Sort = VetSort.Rating })).Should().Equal(["Dr. Ali", "Dr. Zara", "Dr. Omar"], "no reviews comes last");
        (await List(new() { Sort = VetSort.Fee })).Should().Equal("Dr. Zara", "Dr. Omar", "Dr. Ali");
        (await List(new() { Sort = VetSort.Experience })).Should().Equal("Dr. Zara", "Dr. Ali", "Dr. Omar");
        (await List(new() { Specialization = "surgery" })).Should().Equal("Dr. Ali", "Dr. Omar");
        (await List(new() { Search = "MODEL" })).Should().Equal(["Dr. Ali"], "by where the clinic is");
        (await List(new() { Search = "dent" })).Should().Equal("Dr. Zara");
        (await Vets(FakeCurrentUser.Owner(1)).GetSpecializationsAsync()).Data.Should().Equal("Dentistry", "Surgery");
    }

    [Fact]
    public async Task VetLists_SayWhenEachVetIsNextFree()
    {
        var tuesday = new DateTimeOffset(2026, 1, 6, 9, 10, 0, TimeSpan.FromHours(5)); // 09:10 in Karachi
        var busy = AddVet("Dr. Busy");
        var noHours = AddVet("Dr. No Hours");
        _db.VetAvailabilities.Add(new VetAvailability
        {
            VetId = busy.VetId, DayOfWeek = DayOfWeek.Tuesday, StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(10, 30), SlotDurationMinutes = 30,
        });
        void Book(DateTimeOffset at, AppointmentStatus status) => _db.VetAppointments.Add(
            new VetAppointment { VetId = busy.VetId, PetId = 1, PetOwnerId = 1, AppointmentDateTime = at.UtcDateTime, Status = status });
        Book(tuesday.AddMinutes(20), AppointmentStatus.Confirmed); // 09:30
        Book(tuesday.AddMinutes(50), AppointmentStatus.Cancelled); // 10:00, free again
        await _db.SaveChangesAsync();

        async Task<DateTime?> NextFree(Vet vet) => (await Vets(FakeCurrentUser.Owner(1), tuesday).GetByIdAsync(vet.VetId)).Data!.NextAvailableAt;

        (await NextFree(busy)).Should().Be(tuesday.AddMinutes(50).UtcDateTime, "09:00 has passed and 09:30 is taken");
        (await NextFree(noHours)).Should().BeNull();

        Book(tuesday.AddMinutes(50), AppointmentStatus.Pending);
        await _db.SaveChangesAsync();
        (await NextFree(busy)).Should().Be(tuesday.AddDays(7).AddMinutes(-10).UtcDateTime, "the day is full, so next Tuesday at 09:00");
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

    [Theory]
    [InlineData("2026-01-05T20:30:00Z", true)]  // 01:30 in Karachi: open until 02:00
    [InlineData("2026-01-05T22:00:00Z", false)] // 03:00
    public async Task OpenNow_KnowsPharmaciesThatCloseAfterMidnight(string instant, bool open)
    {
        _db.Stores.Add(new Store { StoreName = "Night", ContactNumber = "1", OpeningTime = new(18, 0), ClosingTime = new(2, 0) });
        await _db.SaveChangesAsync();

        (await Stores(DateTimeOffset.Parse(instant)).GetOpenNowAsync()).Data!.Any().Should().Be(open);
    }

    // ------------------------------------------------------------------ adding and changing labs and pharmacies

    private static SaveLabDto LabDetails(string phone = "042 111", decimal discount = 10) =>
        new() { LabName = " City Lab ", Specialization = "Blood tests", LabAddress = "1 Mall Road", ContactNumber = phone, Discount = discount };

    private static SaveStoreDto StoreDetails(string phone = "042 111", int opens = 9, int closes = 21) => new()
    {
        StoreName = "Care", StoreAddress = "1 Mall Road", ContactNumber = phone, OpeningTime = new(opens, 0), ClosingTime = new(closes, 0),
    };

    [Fact]
    public async Task AClosedLab_IsFoundByAdminsOnly_AndSaysWhatIsStillBooked()
    {
        var admin = Labs(FakeCurrentUser.Admin());
        var id = (await admin.CreateAsync(LabDetails())).Data!.LabId;
        LabAppointment Visit(int days, AppointmentStatus status) =>
            new() { LabId = id, PetOwnerId = 1, PetId = 1, AppointmentDateTime = DateTime.UtcNow.AddDays(days), Status = status };
        _db.AddRange(Visit(2, AppointmentStatus.Pending), Visit(3, AppointmentStatus.Confirmed), Visit(3, AppointmentStatus.Cancelled),
            Visit(-2, AppointmentStatus.Confirmed));
        await _db.SaveChangesAsync();
        var staff = Labs(FakeCurrentUser.LabTechnician(id));
        (await staff.SetActiveAsync(id, false)).ErrorType.Should().Be(ErrorType.Forbidden);
        (await admin.SetActiveAsync(999, false)).ErrorType.Should().Be(ErrorType.NotFound);

        (await admin.SetActiveAsync(id, false)).Data.Should().BeEquivalentTo(new { IsActive = false, UpcomingVisits = 2 });

        var owner = Labs(FakeCurrentUser.Owner(1));
        (await owner.GetPagedAsync(1, 10)).Data!.Items.Should().BeEmpty();
        (await owner.SearchAsync("city")).Data.Should().BeEmpty();
        (await admin.GetPagedAsync(1, 10)).Data!.Items.Should().ContainSingle(l => !l.IsActive);
        (await admin.SearchAsync("city")).Data.Should().ContainSingle();
        (await owner.GetByIdAsync(id)).Data.Should().BeEquivalentTo(new { IsActive = false, UpcomingVisits = (int?)null }, "past visits link to it");
        (await staff.GetTestSettingsAsync(id)).IsSuccess.Should().BeTrue("its staff finish their work");
        (await admin.UpdateAsync(id, LabDetails(discount: 5))).Data!.IsActive.Should().BeFalse("changing its details doesn't reopen it");
        (await admin.SetActiveAsync(id, true)).Data!.IsActive.Should().BeTrue();
        (await owner.GetPagedAsync(1, 10)).Data!.Items.Should().ContainSingle();
    }

    [Fact]
    public async Task AClosedPharmacy_IsFoundByAdminsOnly_AndSaysWhatIsStillOnOrder()
    {
        var admin = Stores(DateTimeOffset.UtcNow);
        var id = (await admin.CreateAsync(StoreDetails())).Data!.StoreId;
        foreach (var status in Enum.GetValues<OrderStatus>())
        {
            _db.Add(new MedicineOrder { StoreId = id, PetOwnerId = 1, Status = status, DeliveryAddress = "x" });
        }

        await _db.SaveChangesAsync();
        (await Stores(DateTimeOffset.UtcNow, FakeCurrentUser.StoreManager(id)).SetActiveAsync(id, false)).ErrorType.Should().Be(ErrorType.Forbidden);

        (await admin.SetActiveAsync(id, false)).Data.Should().BeEquivalentTo(new { IsActive = false, OpenOrders = 3 });

        var owner = Stores(DateTimeOffset.UtcNow, FakeCurrentUser.Owner(1));
        (await owner.GetPagedAsync(1, 10)).Data!.Items.Should().BeEmpty();
        (await owner.SearchAsync("care")).Data.Should().BeEmpty();
        (await admin.SearchAsync("care")).Data.Should().ContainSingle(s => !s.IsActive);
        (await owner.GetWithInventoryAsync(id)).Data.Should().BeEquivalentTo(new { IsActive = false, OpenOrders = (int?)null });
        (await admin.GetWithInventoryAsync(id)).Data!.OpenOrders.Should().Be(3);
        (await admin.SetActiveAsync(id, true)).Data!.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task ALabsDetails_AreChangedByAdminsOnly_AndItsNumberIsItsOwn()
    {
        var admin = Labs(FakeCurrentUser.Admin());
        var first = (await admin.CreateAsync(LabDetails())).Data!;
        first.LabName.Should().Be("City Lab");
        (await admin.CreateAsync(LabDetails(" 042 111 "))).ErrorType.Should().Be(ErrorType.Conflict);
        var second = (await admin.CreateAsync(LabDetails("042 222"))).Data!;

        (await admin.UpdateAsync(second.LabId, LabDetails())).ErrorType.Should().Be(ErrorType.Conflict);
        (await admin.UpdateAsync(first.LabId, LabDetails(discount: 20))).Data!.Discount.Should().Be(20, "its own number isn't taken");
        (await admin.UpdateAsync(999, LabDetails())).ErrorType.Should().Be(ErrorType.NotFound);
        (await Labs(FakeCurrentUser.LabTechnician(first.LabId)).UpdateAsync(first.LabId, LabDetails())).ErrorType.Should().Be(ErrorType.Forbidden);
    }

    [Theory]
    [InlineData(9, 21, true)]
    [InlineData(18, 2, true)] // past midnight
    [InlineData(9, 9, false)]
    public void APharmacy_OpensAndCloses(int opens, int closes, bool valid) =>
        new SaveStoreValidator().Validate(StoreDetails(opens: opens, closes: closes)).IsValid.Should().Be(valid);

    [Fact]
    public void PlacesNeedTheirDetails()
    {
        new SaveLabValidator().Validate(LabDetails()).IsValid.Should().BeTrue();
        new SaveLabValidator().Validate(LabDetails(discount: 100)).IsValid.Should().BeFalse("nothing can't be paid");
        new SaveLabValidator().Validate(LabDetails(phone: "none")).IsValid.Should().BeFalse();
        new SaveLabValidator().Validate(new SaveLabDto()).Errors.Select(e => e.PropertyName).Distinct()
            .Should().BeEquivalentTo("LabName", "Specialization", "LabAddress", "ContactNumber");
        new SaveStoreValidator().Validate(new SaveStoreDto()).Errors.Select(e => e.PropertyName).Distinct()
            .Should().BeEquivalentTo("StoreName", "StoreAddress", "ContactNumber", "OpeningTime", "ClosingTime");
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

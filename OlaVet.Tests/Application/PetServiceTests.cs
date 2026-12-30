using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Pet;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Implementations;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Repositories;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Application;

public sealed class PetServiceTests : IDisposable
{
    private readonly OlaVetDbContext _db = new(new DbContextOptionsBuilder<OlaVetDbContext>()
        .UseInMemoryDatabase($"pets-{Guid.NewGuid()}").Options);

    private readonly PetOwner _ann;
    private readonly PetOwner _bob;
    private readonly Pet _annsDog;
    private readonly Pet _bobsDog;

    public PetServiceTests()
    {
        _ann = new PetOwner { OwnerName = "Ann", Email = "ann@x.test", ContactNumber = "1" };
        _bob = new PetOwner { OwnerName = "Bob", Email = "bob@x.test", ContactNumber = "2" };
        _annsDog = new Pet { Name = "Rex", Species = "Dog", PetOwner = _ann };
        _bobsDog = new Pet { Name = "Fido", Species = "Dog", PetOwner = _bob };
        _db.AddRange(_annsDog, _bobsDog);
        _db.SaveChanges();
    }

    public void Dispose() => _db.Dispose();

    private PetService As(ICurrentUser user) => new(new UnitOfWork(_db), user, TimeProvider.System, NullLogger<PetService>.Instance);

    [Fact]
    public async Task Owners_GetTheSamePagedShape_ContainingOnlyTheirPets()
    {
        var page = (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetPagedAsync(1, 10)).Data!;

        page.Items.Select(p => p.Name).Should().Equal("Rex");
        page.TotalCount.Should().Be(1);
    }

    [Fact]
    public async Task Admins_SeeAllPets()
    {
        var page = (await As(FakeCurrentUser.Admin()).GetPagedAsync(1, 10)).Data!;

        page.TotalCount.Should().Be(2);
    }

    [Fact]
    public async Task Pets_ComeWithTheirOwner_AndTheirNextAndLastVisit()
    {
        var now = DateTime.UtcNow;
        VetAppointment AtVet(DateTime at, AppointmentStatus status) =>
            new() { Pet = _annsDog, PetOwner = _ann, VetId = 1, AppointmentDateTime = at, Status = status };
        LabAppointment AtLab(DateTime at, AppointmentStatus status) =>
            new() { Pet = _annsDog, PetOwner = _ann, LabId = 1, AppointmentDateTime = at, Status = status };
        _db.AddRange(
            AtVet(now.AddDays(-30), AppointmentStatus.Completed),
            AtVet(now.AddDays(-2), AppointmentStatus.NoShow),
            AtVet(now.AddDays(1), AppointmentStatus.Cancelled),
            AtVet(now.AddDays(9), AppointmentStatus.Confirmed),
            AtLab(now.AddDays(-10), AppointmentStatus.Completed),
            AtLab(now.AddDays(4), AppointmentStatus.Pending));
        await _db.SaveChangesAsync();

        var rex = (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetPagedAsync(1, 10)).Data!.Items.Single();

        rex.OwnerName.Should().Be("Ann");
        rex.NextVisitAt.Should().Be(now.AddDays(4), "the lab comes before the vet, and the cancelled visit doesn't count");
        rex.LastVisitAt.Should().Be(now.AddDays(-10), "a visit nobody came to isn't one");

        var fido = (await As(FakeCurrentUser.Admin()).GetWithOwnerAsync(_bobsDog.PetId)).Data!;
        (fido.OwnerName, fido.NextVisitAt, fido.LastVisitAt).Should().Be(("Bob", null, null));

        var forLab = (await As(FakeCurrentUser.LabTechnician(1)).GetByIdAsync(_annsDog.PetId)).Data!;
        (forLab.OwnerName, forLab.NextVisitAt, forLab.LastVisitAt).Should().Be(("Ann", null, null), "a lab isn't told where else a pet goes");
    }

    // Vets see the pets they have an appointment with: covered on PostgreSQL by Integration/CareScopeTests.
    [Fact]
    public async Task AVetWithNoAppointments_SeesNoPets()
    {
        var vet = As(FakeCurrentUser.Vet());

        (await vet.GetPagedAsync(1, 10)).Data!.TotalCount.Should().Be(0);
        (await vet.GetByIdAsync(_annsDog.PetId)).ErrorType.Should().Be(ErrorType.NotFound);
    }

    [Fact]
    public async Task AnotherOwnersPet_IsReportedAsNotFound()
    {
        var result = await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetByIdAsync(_bobsDog.PetId);

        result.ErrorType.Should().Be(ErrorType.NotFound, "existence of other owners' pets isn't revealed");
    }

    [Fact]
    public async Task SpeciesList_NoLongerLeaksOtherOwnersPets()
    {
        var dogs = (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetBySpeciesAsync("Dog")).Data!;

        dogs.Select(p => p.Name).Should().Equal("Rex");
    }

    [Fact]
    public async Task Owners_CanOnlyRegisterPetsForThemselves()
    {
        var result = await As(FakeCurrentUser.Owner(_ann.PetOwnerId))
            .CreateAsync(new CreatePetDto { PetOwnerId = _bob.PetOwnerId, Name = "Sneaky", Species = "Cat" });

        result.ErrorType.Should().Be(ErrorType.Forbidden);
    }

    [Fact]
    public async Task Update_ReplacesTheDetails_IncludingWeight()
    {
        var result = await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).UpdateAsync(_annsDog.PetId,
            new UpdatePetDto { Name = "Rex II", Species = "Dog", PetWeight = 21.5m, Gender = "Male" });

        result.Data!.PetWeight.Should().Be(21.5m);
        (await _db.Pets.SingleAsync(p => p.PetId == _annsDog.PetId)).Name.Should().Be("Rex II");
    }

    [Fact]
    public async Task DeletedPets_DisappearFromListsAndLookups()
    {
        var service = As(FakeCurrentUser.Admin());

        (await service.DeleteAsync(_annsDog.PetId)).IsSuccess.Should().BeTrue();

        (await service.GetByIdAsync(_annsDog.PetId)).ErrorType.Should().Be(ErrorType.NotFound);
        (await service.GetPagedAsync(1, 10)).Data!.Items.Select(p => p.Name).Should().Equal("Fido");
    }

    [Fact]
    public async Task APetWithBookedVisits_IsKept_UntilTheyAreCancelled()
    {
        var now = DateTime.UtcNow;
        var atVet = new VetAppointment
        {
            Pet = _annsDog, PetOwner = _ann, VetId = 1, AppointmentDateTime = now.AddDays(3), Status = AppointmentStatus.Confirmed,
        };
        var atLab = new LabAppointment
        {
            Pet = _annsDog, PetOwner = _ann, LabId = 1, AppointmentDateTime = now.AddDays(5), Status = AppointmentStatus.Pending,
        };
        var longAgo = new VetAppointment
        {
            Pet = _annsDog, PetOwner = _ann, VetId = 1, AppointmentDateTime = now.AddDays(-3), Status = AppointmentStatus.Confirmed,
        };
        _db.AddRange(atVet, atLab, longAgo);
        await _db.SaveChangesAsync();
        var service = As(FakeCurrentUser.Owner(_ann.PetOwnerId));

        (await service.DeleteAsync(_annsDog.PetId)).Error.Should().Be("Rex still has 2 visits booked. Cancel them first.");

        atVet.Status = AppointmentStatus.Cancelled;
        await _db.SaveChangesAsync();
        (await service.DeleteAsync(_annsDog.PetId)).Error.Should().Be("Rex still has a visit booked. Cancel it first.");
        _annsDog.IsActive.Should().BeTrue();

        atLab.Status = AppointmentStatus.Cancelled;
        await _db.SaveChangesAsync();
        (await service.DeleteAsync(_annsDog.PetId)).IsSuccess.Should().BeTrue("a visit in the past has nothing left to cancel");
    }
}

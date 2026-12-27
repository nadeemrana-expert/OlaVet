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

    private PetService As(ICurrentUser user) => new(new UnitOfWork(_db), user, NullLogger<PetService>.Instance);

    [Fact]
    public async Task Owners_GetTheSamePagedShape_ContainingOnlyTheirPets()
    {
        var page = (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetPagedAsync(1, 10)).Data!;

        page.Items.Select(p => p.Name).Should().Equal("Rex");
        page.TotalCount.Should().Be(1);
    }

    [Fact]
    public async Task Staff_SeeAllPets()
    {
        var page = (await As(FakeCurrentUser.Vet()).GetPagedAsync(1, 10)).Data!;

        page.TotalCount.Should().Be(2);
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
    public async Task MedicalHistory_IncludesTheVetsName_AndTheBreed()
    {
        _annsDog.Breed = "Labrador";
        _db.MedicalRecords.Add(new MedicalRecord
        {
            Pet = _annsDog, PetOwner = _ann, RecordType = MedicalRecordType.Vaccination,
            Vet = new Vet { VetName = "Dr. Khan", ContactNumber = "3" },
        });
        await _db.SaveChangesAsync();

        var history = (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetMedicalHistoryAsync(_annsDog.PetId)).Data!;

        history.Breed.Should().Be("Labrador");
        history.MedicalRecords.Single().VetName.Should().Be("Dr. Khan");
    }
}

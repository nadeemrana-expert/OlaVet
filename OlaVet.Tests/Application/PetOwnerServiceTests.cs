using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.PetOwner;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Implementations;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Repositories;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Application;

public sealed class PetOwnerServiceTests : IDisposable
{
    private readonly OlaVetDbContext _db = new(new DbContextOptionsBuilder<OlaVetDbContext>()
        .UseInMemoryDatabase($"owners-{Guid.NewGuid()}").Options);

    private readonly PetOwner _ann = new() { OwnerName = "Ann", Email = "ann@x.test", ContactNumber = "1" };
    private readonly PetOwner _bob = new() { OwnerName = "Bob", Email = "bob@x.test", ContactNumber = "2" };

    public PetOwnerServiceTests()
    {
        _db.AddRange(_ann, _bob);
        _db.SaveChanges();
    }

    public void Dispose() => _db.Dispose();

    private PetOwnerService As(ICurrentUser user) => new(new UnitOfWork(_db), user, TimeProvider.System, NullLogger<PetOwnerService>.Instance);

    [Fact]
    public async Task Owners_CanReadOnlyTheirOwnProfile()
    {
        var service = As(FakeCurrentUser.Owner(_ann.PetOwnerId));

        (await service.GetByIdAsync(_ann.PetOwnerId)).IsSuccess.Should().BeTrue();
        (await service.GetByIdAsync(_bob.PetOwnerId)).ErrorType.Should().Be(ErrorType.NotFound);
    }

    [Fact]
    public async Task AddFunds_IsAdminOnly()
    {
        var result = await As(FakeCurrentUser.Owner(_ann.PetOwnerId))
            .AddFundsAsync(_ann.PetOwnerId, new AddFundsDto { Amount = 1_000_000 });

        result.ErrorType.Should().Be(ErrorType.Forbidden, "owners must not be able to mint money into their own wallet");
        (await _db.PetOwners.SingleAsync(o => o.PetOwnerId == _ann.PetOwnerId)).Wallet.Should().Be(0);
    }

    [Fact]
    public async Task AddFunds_UpdatesTheBalance_AndWritesALedgerEntry()
    {
        var result = await As(FakeCurrentUser.Admin())
            .AddFundsAsync(_ann.PetOwnerId, new AddFundsDto { Amount = 2500, Reference = "Cash at reception" });

        result.Data!.Wallet.Should().Be(2500);
        var entry = await _db.WalletTransactions.SingleAsync();
        entry.Should().BeEquivalentTo(new { Type = WalletTransactionType.TopUp, Amount = 2500m, BalanceAfter = 2500m, Reference = "Top-up: Cash at reception" });
    }

    [Fact]
    public async Task OpeningBalance_IsRecordedInTheLedger()
    {
        var created = (await As(FakeCurrentUser.Admin()).CreateAsync(new CreatePetOwnerDto
        {
            OwnerName = "Cara", Email = "cara@x.test", ContactNumber = "3", InitialWalletBalance = 500,
        })).Data!;

        created.Wallet.Should().Be(500);
        (await _db.WalletTransactions.SingleAsync()).BalanceAfter.Should().Be(500);
    }

    [Fact]
    public async Task DuplicateEmail_IsAConflict()
    {
        var result = await As(FakeCurrentUser.Admin()).CreateAsync(new CreatePetOwnerDto
        {
            OwnerName = "Ann again", Email = "ann@x.test", ContactNumber = "4",
        });

        result.ErrorType.Should().Be(ErrorType.Conflict);
    }

    [Fact]
    public async Task WithPets_ListsOnlyActivePets()
    {
        _db.Pets.AddRange(
            new Pet { Name = "Rex", Species = "Dog", PetOwner = _ann },
            new Pet { Name = "Gone", Species = "Cat", PetOwner = _ann, IsActive = false });
        await _db.SaveChangesAsync();

        var owner = (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetWithPetsAsync(_ann.PetOwnerId)).Data!;

        owner.Pets.Select(p => p.Name).Should().Equal("Rex");
    }

    [Fact]
    public async Task TheOwnerDirectory_ShowsWalletsToAdminsOnly()
    {
        _ann.TopUp(500, "Top-up", DateTime.UtcNow);
        await _db.SaveChangesAsync();

        var vetList = (await As(FakeCurrentUser.Vet()).GetPagedAsync(1, 10)).Data!.Items;
        var vetSearch = (await As(FakeCurrentUser.Vet()).SearchAsync("Ann")).Data!;
        var adminList = (await As(FakeCurrentUser.Admin()).GetPagedAsync(1, 10)).Data!.Items;

        vetList.Should().OnlyContain(o => o.Wallet == null);
        vetSearch.Should().OnlyContain(o => o.Wallet == null);
        adminList.Single(o => o.OwnerName == "Ann").Wallet.Should().Be(500);
    }

    [Fact]
    public async Task DeletedOwners_AreLeftOutOfTheList()
    {
        var admin = As(FakeCurrentUser.Admin());
        await admin.DeleteAsync(_bob.PetOwnerId);

        (await admin.GetPagedAsync(1, 10)).Data!.Items.Select(o => o.OwnerName).Should().Equal("Ann");
    }

    [Fact]
    public async Task WalletHistory_IsNewestFirst_ForTheOwnerOrAnAdmin()
    {
        _ann.TopUp(100, "First", DateTime.UtcNow);
        _ann.TopUp(200, "Second", DateTime.UtcNow);
        await _db.SaveChangesAsync();

        var history = (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetWalletTransactionsAsync(_ann.PetOwnerId, 1, 10)).Data!;
        history.Items.Select(t => t.Reference).Should().Equal("Second", "First");
        history.Items.First().BalanceAfter.Should().Be(300);

        (await As(FakeCurrentUser.Admin()).GetWalletTransactionsAsync(_ann.PetOwnerId, 1, 10)).Data!.TotalCount.Should().Be(2);
        (await As(FakeCurrentUser.Owner(_bob.PetOwnerId)).GetWalletTransactionsAsync(_ann.PetOwnerId, 1, 10))
            .ErrorType.Should().Be(ErrorType.NotFound);
        (await As(FakeCurrentUser.Vet()).GetWalletTransactionsAsync(_ann.PetOwnerId, 1, 10))
            .ErrorType.Should().Be(ErrorType.NotFound, "staff don't see owners' wallets");
    }
}

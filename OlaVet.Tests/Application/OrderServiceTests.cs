using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Order;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Implementations;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Repositories;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Application;

public sealed class OrderServiceTests : IDisposable
{
    private readonly OlaVetDbContext _db = new(new DbContextOptionsBuilder<OlaVetDbContext>()
        .UseInMemoryDatabase($"orders-{Guid.NewGuid()}").Options);

    private readonly PetOwner _ann = new() { OwnerName = "Ann", Email = "a@x", ContactNumber = "1", HomeAddress = "1 Mall Road" };
    private readonly PetOwner _bob = new() { OwnerName = "Bob", Email = "b@x", ContactNumber = "2" };
    private readonly Store _store = new() { StoreName = "Pharmacy", ContactNumber = "1" };
    private readonly Store _otherStore = new() { StoreName = "Other", ContactNumber = "2" };
    private readonly Medicine _amoxicillin = new() { MedicineName = "Amoxicillin", Price = 250 };
    private readonly Medicine _meloxicam = new() { MedicineName = "Meloxicam", Price = 400 };

    public OrderServiceTests()
    {
        _db.AddRange(_ann, _bob, _store, _otherStore);
        _db.AddRange(
            new Inventory { Store = _store, Medicine = _amoxicillin, Quantity = 10 },
            new Inventory { Store = _store, Medicine = _meloxicam, Quantity = 1 });
        _db.SaveChanges();
    }

    public void Dispose() => _db.Dispose();

    private OrderService As(ICurrentUser user) =>
        new(new UnitOfWork(_db), user, new FixedClock(new DateTimeOffset(2026, 1, 5, 9, 0, 0, TimeSpan.Zero)), NullLogger<OrderService>.Instance);

    private CreateOrderDto Order(int ownerId, int storeId, params (int MedicineId, int Quantity)[] items) => new()
    {
        PetOwnerId = ownerId,
        StoreId = storeId,
        Items = items.Select(i => new CreateOrderItemDto { MedicineId = i.MedicineId, Quantity = i.Quantity }).ToList(),
    };

    [Fact]
    public async Task PlacingAnOrder_SnapshotsPrices_MergesDuplicateLines_AndComputesTheTotal()
    {
        var result = await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(
            Order(_ann.PetOwnerId, _store.StoreId, (_amoxicillin.MedicineId, 2), (_amoxicillin.MedicineId, 1), (_meloxicam.MedicineId, 1)));

        var order = result.Data!;
        order.Items.Should().HaveCount(2);
        order.Items.Single(i => i.MedicineName == "Amoxicillin").Should().BeEquivalentTo(new { Quantity = 3, UnitPrice = 250m, Subtotal = 750m });
        order.TotalAmount.Should().Be(1150);
        order.Status.Should().Be("Pending");
        order.DeliveryAddress.Should().Be("1 Mall Road", "it defaults to the owner's home address");

        _amoxicillin.Price = 999; // a later price change...
        await _db.SaveChangesAsync();
        (await _db.MedicineOrderDetails.SingleAsync(d => d.MedicineId == _amoxicillin.MedicineId)).UnitPrice.Should().Be(250, "...doesn't change what was charged");
    }

    [Fact]
    public async Task Ordering_MoreThanIsInStock_OrSomethingTheStoreDoesntSell_IsRejected()
    {
        var notSold = new Medicine { MedicineName = "Ivermectin", Price = 100 };
        _db.Medicines.Add(notSold);
        await _db.SaveChangesAsync();

        var result = await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(
            Order(_ann.PetOwnerId, _store.StoreId, (_meloxicam.MedicineId, 2), (notSold.MedicineId, 1)));

        result.ErrorType.Should().Be(ErrorType.Validation);
        result.Errors.Should().Contain(e => e.Contains("Only 1 of Meloxicam")).And.Contain(e => e.Contains("isn't sold"));
        (await _db.MedicineOrders.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task Owners_CanOnlyOrderForThemselves()
    {
        var result = await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(Order(_bob.PetOwnerId, _store.StoreId, (_amoxicillin.MedicineId, 1)));

        result.ErrorType.Should().Be(ErrorType.Forbidden);
    }

    [Fact]
    public async Task OrderLists_AreScopedToTheOwner_OrToTheManagersStore()
    {
        AddOrder(_ann, _store);
        AddOrder(_bob, _store);
        AddOrder(_bob, _otherStore);

        (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetPagedAsync(1, 10)).Data!.TotalCount.Should().Be(1);
        (await As(FakeCurrentUser.StoreManager(_store.StoreId)).GetPagedAsync(1, 10)).Data!.TotalCount.Should().Be(2);
        (await As(FakeCurrentUser.Admin()).GetPagedAsync(1, 10)).Data!.TotalCount.Should().Be(3);
        (await As(FakeCurrentUser.StoreManager(storeId: null)).GetPagedAsync(1, 10)).ErrorType.Should().Be(ErrorType.Forbidden);
    }

    [Fact]
    public async Task PendingOrders_NoLongerExposeOtherCustomersOrders()
    {
        AddOrder(_ann, _store);
        AddOrder(_bob, _store);

        var pending = (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetPendingAsync()).Data!;

        pending.Select(o => o.Owner!.OwnerName).Should().Equal("Ann");
    }

    [Fact]
    public async Task AnotherCustomersOrder_IsNotFound()
    {
        var bobs = AddOrder(_bob, _store);

        (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetByIdAsync(bobs.MedicineOrderId)).ErrorType.Should().Be(ErrorType.NotFound);
        (await As(FakeCurrentUser.StoreManager(_otherStore.StoreId)).GetByIdAsync(bobs.MedicineOrderId)).ErrorType.Should().Be(ErrorType.NotFound);
        (await As(FakeCurrentUser.StoreManager(_store.StoreId)).GetByIdAsync(bobs.MedicineOrderId)).IsSuccess.Should().BeTrue();
    }

    private MedicineOrder AddOrder(PetOwner owner, Store store)
    {
        var order = new MedicineOrder { PetOwner = owner, Store = store, Status = OrderStatus.Pending, TotalAmount = 100 };
        _db.MedicineOrders.Add(order);
        _db.SaveChanges();
        return order;
    }
}

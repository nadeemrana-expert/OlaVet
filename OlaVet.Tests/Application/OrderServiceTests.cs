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

    private readonly PetOwner _ann = new() { OwnerName = "Ann", Email = "a@x", ContactNumber = "1", HomeAddress = "1 Mall Road", Wallet = 5000 };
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
    public async Task AnOrder_IsRefused_WhenItNoLongerCostsWhatTheOwnerAgreedTo()
    {
        var wallet = _ann.Wallet;
        var order = Order(_ann.PetOwnerId, _store.StoreId, (_amoxicillin.MedicineId, 2)) with { ExpectedTotal = 500 };
        _amoxicillin.Price = 300;
        await _db.SaveChangesAsync();

        var refused = await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(order);

        refused.ErrorType.Should().Be(ErrorType.Conflict);
        refused.Error.Should().Contain("from Rs 500 to Rs 600");
        _ann.Wallet.Should().Be(wallet);
        (await _db.Inventories.SingleAsync(i => i.MedicineId == _amoxicillin.MedicineId)).Quantity.Should().Be(10);
        (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(order with { ExpectedTotal = 600 })).Data!.TotalAmount.Should().Be(600);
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

        (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).GetPagedAsync(new())).Data!.TotalCount.Should().Be(1);
        (await As(FakeCurrentUser.StoreManager(_store.StoreId)).GetPagedAsync(new())).Data!.TotalCount.Should().Be(2);
        (await As(FakeCurrentUser.Admin()).GetPagedAsync(new())).Data!.TotalCount.Should().Be(3);
        (await As(FakeCurrentUser.StoreManager(storeId: null)).GetPagedAsync(new())).ErrorType.Should().Be(ErrorType.Forbidden);
    }

    [Fact]
    public async Task OrderLists_SayWhatWasOrdered_AndSplitOpenFromFinished()
    {
        var older = AddOrder(_ann, _store);
        var newer = AddOrder(_bob, _store);
        var delivered = AddOrder(_bob, _store);
        older.OrderDateTime = newer.OrderDateTime.AddDays(-3);
        newer.Status = OrderStatus.Dispatched;
        delivered.Status = OrderStatus.Delivered;
        newer.MedicineOrderDetails.Add(new MedicineOrderDetail { Medicine = _meloxicam, Quantity = 2, UnitPrice = 400 });
        await _db.SaveChangesAsync();
        _db.ChangeTracker.Clear();

        async Task<IReadOnlyList<MedicineOrderSummaryDto>> List(OrderListQuery query) =>
            (await As(FakeCurrentUser.StoreManager(_store.StoreId)).GetPagedAsync(query)).Data!.Items.ToList();

        var open = await List(new() { Open = true });
        open.Select(o => o.MedicineOrderId).Should().Equal([older.MedicineOrderId, newer.MedicineOrderId], "the longest waiting comes first");
        open[1].Items.Should().Contain(i => i.MedicineName == "Meloxicam" && i.Quantity == 2);

        (await List(new() { Open = false })).Should().ContainSingle(o => o.MedicineOrderId == delivered.MedicineOrderId);
        (await List(new() { Open = true, Status = OrderStatus.Pending })).Should().ContainSingle(o => o.MedicineOrderId == older.MedicineOrderId);
        (await List(new() { Open = true, Status = OrderStatus.Delivered })).Should().BeEmpty();
        (await List(new() { Search = "meloxi" })).Should().ContainSingle(o => o.MedicineOrderId == newer.MedicineOrderId);
        (await List(new() { Search = "ann" })).Should().ContainSingle(o => o.MedicineOrderId == older.MedicineOrderId);
        (await List(new() { Search = $"#{delivered.MedicineOrderId}" })).Should().ContainSingle(o => o.MedicineOrderId == delivered.MedicineOrderId);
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

    // ------------------------------------------------------------------ payment, stock and workflow

    private async Task<int> Stock(Medicine medicine) =>
        (await _db.Inventories.AsNoTracking().SingleAsync(i => i.StoreId == _store.StoreId && i.MedicineId == medicine.MedicineId)).Quantity;

    private async Task<decimal> Wallet(PetOwner owner) =>
        (await _db.PetOwners.AsNoTracking().SingleAsync(o => o.PetOwnerId == owner.PetOwnerId)).Wallet;

    private async Task<MedicineOrderDto> AnnOrders(params (int MedicineId, int Quantity)[] items) =>
        (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).CreateAsync(Order(_ann.PetOwnerId, _store.StoreId, items))).Data!;

    [Fact]
    public async Task PlacingAnOrder_TakesTheStockAndThePayment()
    {
        var order = await AnnOrders((_amoxicillin.MedicineId, 4));

        order.Payment.Should().BeEquivalentTo(new { Amount = 1000m, RefundedAt = (DateTime?)null });
        (await Stock(_amoxicillin)).Should().Be(6);
        (await Wallet(_ann)).Should().Be(4000);
        (await _db.WalletTransactions.SingleAsync()).Should().BeEquivalentTo(new { Type = WalletTransactionType.Payment, Amount = -1000m });
    }

    [Fact]
    public async Task AnOrderTheWalletCantCover_IsRefused_AndTakesNoStock()
    {
        var result = await As(FakeCurrentUser.Owner(_bob.PetOwnerId)).CreateAsync(Order(_bob.PetOwnerId, _store.StoreId, (_meloxicam.MedicineId, 1)));

        result.ErrorType.Should().Be(ErrorType.Failure);
        result.Error.Should().Contain("(Rs 0)").And.Contain("(Rs 400)");
        (await Stock(_meloxicam)).Should().Be(1);
        (await _db.MedicineOrders.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task TheStore_ConfirmsDispatchesAndDelivers()
    {
        var id = (await AnnOrders((_amoxicillin.MedicineId, 1))).MedicineOrderId;
        var store = As(FakeCurrentUser.StoreManager(_store.StoreId));

        (await store.ChangeStatusAsync(id, new UpdateOrderStatusDto { Status = OrderStatus.Delivered }))
            .ErrorType.Should().Be(ErrorType.Conflict, "it hasn't been dispatched");
        await store.ChangeStatusAsync(id, new UpdateOrderStatusDto { Status = OrderStatus.Confirmed });
        await store.ChangeStatusAsync(id, new UpdateOrderStatusDto { Status = OrderStatus.Dispatched });
        var delivered = (await store.ChangeStatusAsync(id, new UpdateOrderStatusDto { Status = OrderStatus.Delivered })).Data!;

        delivered.Status.Should().Be("Delivered");
        delivered.DeliveredDate.Should().Be(new DateTime(2026, 1, 5, 9, 0, 0, DateTimeKind.Utc));
        (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).ChangeStatusAsync(id, new UpdateOrderStatusDto { Status = OrderStatus.Cancelled }))
            .ErrorType.Should().Be(ErrorType.Conflict);
        (await As(FakeCurrentUser.StoreManager(_otherStore.StoreId)).ChangeStatusAsync(id, new UpdateOrderStatusDto { Status = OrderStatus.Confirmed }))
            .ErrorType.Should().Be(ErrorType.NotFound);
    }

    [Fact]
    public async Task Cancelling_RefundsThePayment_AndReturnsTheStock()
    {
        var pending = (await AnnOrders((_amoxicillin.MedicineId, 3))).MedicineOrderId;
        var confirmed = (await AnnOrders((_amoxicillin.MedicineId, 2))).MedicineOrderId;
        await As(FakeCurrentUser.StoreManager(_store.StoreId)).ChangeStatusAsync(confirmed, new UpdateOrderStatusDto { Status = OrderStatus.Confirmed });
        var ann = As(FakeCurrentUser.Owner(_ann.PetOwnerId));
        (await Stock(_amoxicillin)).Should().Be(5);

        (await ann.ChangeStatusAsync(pending, new UpdateOrderStatusDto { Status = OrderStatus.Cancelled })).Data!.Payment!.RefundedAt.Should().NotBeNull();
        (await ann.ChangeStatusAsync(confirmed, new UpdateOrderStatusDto { Status = OrderStatus.Cancelled }))
            .ErrorType.Should().Be(ErrorType.Forbidden, "once the store confirms, only the store can cancel");
        (await As(FakeCurrentUser.StoreManager(_store.StoreId)).ChangeStatusAsync(confirmed, new UpdateOrderStatusDto { Status = OrderStatus.Cancelled }))
            .IsSuccess.Should().BeTrue();
        (await ann.ChangeStatusAsync(pending, new UpdateOrderStatusDto { Status = OrderStatus.Cancelled })).IsSuccess.Should().BeTrue("repeating is harmless");

        (await Stock(_amoxicillin)).Should().Be(10);
        (await Wallet(_ann)).Should().Be(5000);
        (await _db.WalletTransactions.Where(t => t.Type == WalletTransactionType.Refund).Select(t => t.Reference).ToListAsync())
            .Should().Equal([$"Medicine refunded: {_store.StoreName}", $"Medicine refunded: {_store.StoreName}"], "no double refund");
    }

    [Fact]
    public async Task CancellingAnOrderFromBeforePayments_GivesNothingBack()
    {
        var legacy = AddOrder(_ann, _store); // no payment, no reserved stock

        (await As(FakeCurrentUser.Owner(_ann.PetOwnerId)).ChangeStatusAsync(legacy.MedicineOrderId, new UpdateOrderStatusDto { Status = OrderStatus.Cancelled }))
            .IsSuccess.Should().BeTrue();

        (await Stock(_amoxicillin)).Should().Be(10);
        (await Wallet(_ann)).Should().Be(5000);
    }

    private MedicineOrder AddOrder(PetOwner owner, Store store)
    {
        var order = new MedicineOrder { PetOwner = owner, Store = store, Status = OrderStatus.Pending, TotalAmount = 100 };
        _db.MedicineOrders.Add(order);
        _db.SaveChanges();
        return order;
    }
}

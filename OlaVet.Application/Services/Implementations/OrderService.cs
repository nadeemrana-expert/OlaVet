using Microsoft.Extensions.Logging;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Order;
using OlaVet.Application.Mappings;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class OrderService(IUnitOfWork unitOfWork, ICurrentUser currentUser, TimeProvider clock, ILogger<OrderService> logger)
    : IOrderService
{
    private static readonly OrderStatus[] AwaitingStore = [OrderStatus.Pending, OrderStatus.Confirmed];
    internal static readonly OrderStatus[] Open = [OrderStatus.Pending, OrderStatus.Confirmed, OrderStatus.Dispatched];
    private static readonly OrderStatus[] Closed = [OrderStatus.Delivered, OrderStatus.Cancelled];

    public async Task<Result<PagedResult<MedicineOrderSummaryDto>>> GetPagedAsync(OrderListQuery query, CancellationToken ct = default)
    {
        if (Scope() is not { } scope)
        {
            return Result<PagedResult<MedicineOrderSummaryDto>>.Forbidden();
        }

        var statuses = query.Open switch { true => Open, false => Closed, null => null };
        if (query.Status is { } status)
        {
            statuses = statuses is null || statuses.Contains(status) ? [status] : [];
        }

        var filter = scope with { Statuses = statuses, Search = query.Search };
        var paged = await unitOfWork.MedicineOrders.GetPagedAsync(filter, query.Page, query.PageSize, newestFirst: query.Open != true, ct);
        return new PagedResult<MedicineOrderSummaryDto>(paged.Items.Select(o => o.ToSummaryDto()).ToList(), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<MedicineOrderDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var order = await unitOfWork.MedicineOrders.GetWithDetailsAsync(id);
        return order is not null && CanSee(order)
            ? order.ToDto()
            : Result<MedicineOrderDto>.NotFound($"Order with ID {id} not found");
    }

    public async Task<Result<IReadOnlyList<MedicineOrderSummaryDto>>> GetByOwnerAsync(int ownerId, CancellationToken ct = default)
    {
        if (currentUser.IsOtherOwner(ownerId) || Scope() is not { } scope)
        {
            return Result<IReadOnlyList<MedicineOrderSummaryDto>>.Forbidden();
        }

        var paged = await unitOfWork.MedicineOrders.GetPagedAsync(scope with { PetOwnerId = ownerId }, 1, 100, newestFirst: true, ct);
        return Result<IReadOnlyList<MedicineOrderSummaryDto>>.Success(paged.Items.Select(o => o.ToSummaryDto()).ToList());
    }

    public async Task<Result<IReadOnlyList<MedicineOrderSummaryDto>>> GetPendingAsync(CancellationToken ct = default)
    {
        if (Scope() is not { } scope)
        {
            return Result<IReadOnlyList<MedicineOrderSummaryDto>>.Forbidden();
        }

        var paged = await unitOfWork.MedicineOrders.GetPagedAsync(scope with { Statuses = AwaitingStore }, 1, 100, newestFirst: false, ct);
        return Result<IReadOnlyList<MedicineOrderSummaryDto>>.Success(paged.Items.Select(o => o.ToSummaryDto()).ToList());
    }

    public async Task<Result<MedicineOrderDto>> CreateAsync(CreateOrderDto dto, CancellationToken ct = default)
    {
        if (currentUser.IsOtherOwner(dto.PetOwnerId))
        {
            return Result<MedicineOrderDto>.Forbidden("You can only place orders for yourself.");
        }

        var owner = await unitOfWork.PetOwners.GetByIdAsync(dto.PetOwnerId, ct);
        if (owner is not { IsActive: true })
        {
            return Result<MedicineOrderDto>.Failure($"Pet owner with ID {dto.PetOwnerId} not found", ErrorType.Validation);
        }

        var store = await unitOfWork.Stores.GetByIdAsync(dto.StoreId, ct);
        if (store is null)
        {
            return Result<MedicineOrderDto>.Failure($"Store with ID {dto.StoreId} not found", ErrorType.Validation);
        }

        if (!store.IsActive)
        {
            return Result<MedicineOrderDto>.Failure($"{store.StoreName} is closed and takes no new orders.", ErrorType.Validation);
        }

        // The same medicine twice in one request becomes one line.
        var requested = dto.Items
            .GroupBy(i => i.MedicineId)
            .ToDictionary(g => g.Key, g => g.Sum(i => i.Quantity));

        var stock = (await unitOfWork.Stores.GetInventoryAsync(dto.StoreId, requested.Keys.ToList()))
            .ToDictionary(i => i.MedicineId);

        var problems = new List<string>();
        var order = new MedicineOrder
        {
            PetOwnerId = owner.PetOwnerId,
            StoreId = store.StoreId,
            Status = OrderStatus.Pending,
            OrderDateTime = clock.GetUtcNow().UtcDateTime,
            DeliveryAddress = string.IsNullOrWhiteSpace(dto.DeliveryAddress) ? owner.HomeAddress : dto.DeliveryAddress.Trim(),
        };

        foreach (var (medicineId, quantity) in requested)
        {
            if (!stock.TryGetValue(medicineId, out var line) || !line.Medicine.IsActive)
            {
                problems.Add($"Medicine {medicineId} isn't sold by this store.");
            }
            else if (line.Quantity < quantity)
            {
                problems.Add(line.Quantity == 0
                    ? $"{line.Medicine.MedicineName} has sold out."
                    : $"Only {line.Quantity} of {line.Medicine.MedicineName} left.");
            }
            else
            {
                order.MedicineOrderDetails.Add(new MedicineOrderDetail
                {
                    MedicineId = medicineId,
                    Medicine = line.Medicine,
                    Quantity = quantity,
                    UnitPrice = line.SellingPrice, // this store's price today, kept even if it changes later
                });
            }
        }

        if (problems.Count > 0)
        {
            return Result<MedicineOrderDto>.Failure(problems);
        }

        order.TotalAmount = order.MedicineOrderDetails.Sum(d => d.Subtotal);
        if (Workflow.PriceChanged(dto.ExpectedTotal, order.TotalAmount) is { } changed)
        {
            return Result<MedicineOrderDto>.Conflict(changed);
        }

        if (!owner.CanAfford(order.TotalAmount))
        {
            return Result<MedicineOrderDto>.Failure(
                $"Your wallet balance ({Workflow.Money(owner.Wallet)}) doesn't cover the order ({Workflow.Money(order.TotalAmount)}).");
        }

        order.StorePayment = new StorePayment
        {
            PetOwnerId = owner.PetOwnerId,
            StoreId = store.StoreId,
            Amount = order.TotalAmount,
            PaymentDateTime = order.OrderDateTime,
            PaymentMethod = PaymentMethod.Wallet,
            TransactionId = Workflow.NewTransactionId("ORD"),
        };
        owner.Pay(order.TotalAmount, LedgerText.Medicine(store.StoreName), order.OrderDateTime);

        // Everything checks out: reserve the stock (given back if the order is cancelled).
        foreach (var detail in order.MedicineOrderDetails)
        {
            stock[detail.MedicineId].Quantity -= detail.Quantity;
        }

        // One SaveChanges: the order, its lines, the stock taken, the payment, the balance and the ledger row.
        // Row versions on the inventory and the owner stop two orders taking the same stock or money (409).
        await unitOfWork.MedicineOrders.AddAsync(order, ct);
        await unitOfWork.SaveChangesAsync(ct);

        order.Store = store;
        order.PetOwner = owner;
        logger.LogInformation("Order {OrderId} placed by owner {OwnerId} at store {StoreId} for {Total}",
            order.MedicineOrderId, owner.PetOwnerId, store.StoreId, order.TotalAmount);
        return order.ToDto();
    }

    public async Task<Result<MedicineOrderDto>> ChangeStatusAsync(int id, UpdateOrderStatusDto dto, CancellationToken ct = default)
    {
        var order = await unitOfWork.MedicineOrders.GetWithDetailsAsync(id);
        if (order is null || !CanSee(order))
        {
            return Result<MedicineOrderDto>.NotFound($"Order with ID {id} not found");
        }

        var from = order.Status;
        var to = dto.Status;
        if (from != to && !from.CanTransitionTo(to))
        {
            return Result<MedicineOrderDto>.Conflict(from switch
            {
                OrderStatus.Pending => "This order hasn't been confirmed yet.",
                OrderStatus.Confirmed => "This order hasn't been sent yet.",
                OrderStatus.Dispatched => "This order is already on its way.",
                OrderStatus.Delivered => "This order has already been delivered.",
                _ => "This order has already been cancelled.",
            });
        }

        // The store (or an admin) moves the order along; the owner may cancel it until the store confirms it.
        var isStore = currentUser.IsAdmin() ||
                      (currentUser.IsInRole(RoleNames.StoreManager) && currentUser.StoreId == order.StoreId);
        var isOwner = currentUser.IsPetOwner() && currentUser.PetOwnerId == order.PetOwnerId;
        var mayDo = to == OrderStatus.Cancelled
            ? isStore || (isOwner && from is OrderStatus.Pending or OrderStatus.Cancelled) // repeating a cancel is harmless
            : isStore;
        if (!mayDo)
        {
            return Result<MedicineOrderDto>.Forbidden(isOwner
                ? (to == OrderStatus.Cancelled ? "The pharmacy has already confirmed this order. Call them to cancel it." : "Only the pharmacy can do that.")
                : "You can't change this order.");
        }

        if (from == to)
        {
            return order.ToDto();
        }

        var now = clock.GetUtcNow().UtcDateTime;
        order.Status = to;
        if (to == OrderStatus.Delivered)
        {
            order.DeliveredDate = now;
        }

        // Orders placed before payments existed reserved no stock and took no money, so only paid orders give back.
        if (to == OrderStatus.Cancelled && order.StorePayment is { } payment)
        {
            order.PetOwner.Refund(payment, LedgerText.Medicine(order.Store.StoreName, refunded: true), now);

            var stock = (await unitOfWork.Stores.GetInventoryAsync(order.StoreId, order.MedicineOrderDetails.Select(d => d.MedicineId).ToList()))
                .ToDictionary(i => i.MedicineId);
            foreach (var line in order.MedicineOrderDetails)
            {
                if (stock.TryGetValue(line.MedicineId, out var inventory))
                {
                    inventory.Quantity += line.Quantity;
                }
                else
                {
                    logger.LogWarning("Order {OrderId}: no inventory row for medicine {MedicineId} to return stock to",
                        order.MedicineOrderId, line.MedicineId);
                }
            }
        }

        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Order {OrderId} changed from {From} to {To} by user {UserId}", order.MedicineOrderId, from, to, currentUser.UserId);
        return order.ToDto();
    }

    // ------------------------------------------------------------------ helpers

    /// <summary>
    /// Which orders the caller may list. Null when the caller is a pet owner or store manager without a linked
    /// profile, who therefore may see nothing.
    /// </summary>
    private MedicineOrderFilter? Scope()
    {
        if (currentUser.IsAdmin())
        {
            return new MedicineOrderFilter();
        }

        if (currentUser.IsPetOwner())
        {
            return currentUser.PetOwnerId is { } ownerId ? new MedicineOrderFilter { PetOwnerId = ownerId } : null;
        }

        if (currentUser.IsInRole(RoleNames.StoreManager))
        {
            return currentUser.StoreId is { } storeId ? new MedicineOrderFilter { StoreId = storeId } : null;
        }

        return null;
    }

    private bool CanSee(MedicineOrder order) => Scope() is { } scope &&
        (scope.PetOwnerId is null || scope.PetOwnerId == order.PetOwnerId) &&
        (scope.StoreId is null || scope.StoreId == order.StoreId);
}

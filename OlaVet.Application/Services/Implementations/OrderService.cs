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

    public async Task<Result<PagedResult<MedicineOrderSummaryDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default)
    {
        if (Scope() is not { } scope)
        {
            return Result<PagedResult<MedicineOrderSummaryDto>>.Forbidden();
        }

        var paged = await unitOfWork.MedicineOrders.GetPagedAsync(page, pageSize, scope.OwnerId, scope.StoreId, statuses: null, ct);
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

        var paged = await unitOfWork.MedicineOrders.GetPagedAsync(1, 100, ownerId, scope.StoreId, statuses: null, ct);
        return Result<IReadOnlyList<MedicineOrderSummaryDto>>.Success(paged.Items.Select(o => o.ToSummaryDto()).ToList());
    }

    public async Task<Result<IReadOnlyList<MedicineOrderSummaryDto>>> GetPendingAsync(CancellationToken ct = default)
    {
        if (Scope() is not { } scope)
        {
            return Result<IReadOnlyList<MedicineOrderSummaryDto>>.Forbidden();
        }

        var paged = await unitOfWork.MedicineOrders.GetPagedAsync(1, 100, scope.OwnerId, scope.StoreId, AwaitingStore, ct);
        return Result<IReadOnlyList<MedicineOrderSummaryDto>>.Success(
            paged.Items.OrderBy(o => o.OrderDateTime).Select(o => o.ToSummaryDto()).ToList());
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
        if (store is not { IsActive: true })
        {
            return Result<MedicineOrderDto>.Failure($"Store with ID {dto.StoreId} not found", ErrorType.Validation);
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
                problems.Add($"Only {line.Quantity} of {line.Medicine.MedicineName} in stock.");
            }
            else
            {
                order.MedicineOrderDetails.Add(new MedicineOrderDetail
                {
                    MedicineId = medicineId,
                    Medicine = line.Medicine,
                    Quantity = quantity,
                    UnitPrice = line.Medicine.Price, // the price today, kept even if it changes later
                });
            }
        }

        if (problems.Count > 0)
        {
            return Result<MedicineOrderDto>.Failure(problems);
        }

        order.TotalAmount = order.MedicineOrderDetails.Sum(d => d.Subtotal);
        await unitOfWork.MedicineOrders.AddAsync(order, ct);
        await unitOfWork.SaveChangesAsync(ct);

        order.Store = store;
        order.PetOwner = owner;
        logger.LogInformation("Order {OrderId} placed by owner {OwnerId} at store {StoreId} for {Total}",
            order.MedicineOrderId, owner.PetOwnerId, store.StoreId, order.TotalAmount);
        return order.ToDto();
    }

    // ------------------------------------------------------------------ helpers

    /// <summary>
    /// Which orders the caller may list: null filters mean "all". Returns null when the caller is a pet owner or
    /// store manager without a linked profile, who therefore may see nothing.
    /// </summary>
    private (int? OwnerId, int? StoreId)? Scope()
    {
        if (currentUser.IsAdmin())
        {
            return (null, null);
        }

        if (currentUser.IsPetOwner())
        {
            return currentUser.PetOwnerId is { } ownerId ? (ownerId, null) : null;
        }

        if (currentUser.IsInRole(RoleNames.StoreManager))
        {
            return currentUser.StoreId is { } storeId ? (null, storeId) : null;
        }

        return null;
    }

    private bool CanSee(MedicineOrder order) => Scope() is { } scope &&
        (scope.OwnerId is null || scope.OwnerId == order.PetOwnerId) &&
        (scope.StoreId is null || scope.StoreId == order.StoreId);
}

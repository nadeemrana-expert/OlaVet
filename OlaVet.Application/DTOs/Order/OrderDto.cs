// =============================================
// File: OlaVet.Application/DTOs/Order/OrderDto.cs
// =============================================

using OlaVet.Application.DTOs.Payment;
using OlaVet.Application.DTOs.Review;
using OlaVet.Domain.Enums;

namespace OlaVet.Application.DTOs.Order;

public record OrderStoreDto
{
    public int StoreId { get; init; }
    public string StoreName { get; init; } = string.Empty;
}

public record OrderOwnerDto
{
    public int PetOwnerId { get; init; }
    public string OwnerName { get; init; } = string.Empty;
}

/// <summary>An order as listed.</summary>
public record MedicineOrderSummaryDto
{
    public int MedicineOrderId { get; init; }
    public DateTime OrderDateTime { get; init; }
    public decimal TotalAmount { get; init; }
    public string Status { get; init; } = string.Empty;
    public string? DeliveryAddress { get; init; }
    public DateTime? DeliveredDate { get; init; }
    public OrderStoreDto? Store { get; init; }
    public OrderOwnerDto? Owner { get; init; }
    public IReadOnlyList<OrderItemDto> Items { get; init; } = [];
}

/// <summary>An order with what was paid and the owner's review.</summary>
public record MedicineOrderDto : MedicineOrderSummaryDto
{
    /// <summary>The wallet payment taken when the order was placed; null for orders from before payments existed.</summary>
    public PaymentInfoDto? Payment { get; init; }

    /// <summary>The owner's review, once the order is delivered and reviewed.</summary>
    public ReviewDto? Review { get; init; }
}

public record OrderItemDto
{
    public int OrderDetailId { get; init; }
    public int MedicineId { get; init; }
    public string MedicineName { get; init; } = string.Empty;

    /// <summary>The strength in milligrams, when it has one.</summary>
    public int? Mg { get; init; }

    public int Quantity { get; init; }

    /// <summary>The price when the order was placed.</summary>
    public decimal UnitPrice { get; init; }
    public decimal Subtotal { get; init; }
}

/// <summary>POST /orders</summary>
public record CreateOrderDto
{
    public int PetOwnerId { get; init; }
    public int StoreId { get; init; }
    public List<CreateOrderItemDto> Items { get; init; } = [];

    /// <summary>Defaults to the owner's home address.</summary>
    public string? DeliveryAddress { get; init; }

    /// <summary>
    /// What the owner was shown and agreed to pay. If it costs something else by now, nothing is ordered or paid (409).
    /// Without it, today's price applies.
    /// </summary>
    public decimal? ExpectedTotal { get; init; }
}

public record CreateOrderItemDto
{
    public int MedicineId { get; init; }
    public int Quantity { get; init; }
}

/// <summary>GET /orders. Everything is optional; without <see cref="Open"/> it's all of them, newest first.</summary>
public record OrderListQuery
{
    public int Page { get; init; } = 1;

    /// <summary>1 to 100.</summary>
    public int PageSize { get; init; } = 10;

    /// <summary>
    /// True for orders still to be delivered (pending, confirmed or dispatched), the longest waiting first; false
    /// for the delivered and cancelled ones, newest first.
    /// </summary>
    public bool? Open { get; init; }

    public OrderStatus? Status { get; init; }

    /// <summary>An order number, or part of the owner's, the store's or a medicine's name, in any case.</summary>
    public string? Search { get; init; }
}

/// <summary>PATCH /orders/{id}/status</summary>
public record UpdateOrderStatusDto
{
    public OrderStatus Status { get; init; }
}

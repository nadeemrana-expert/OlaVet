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

/// <summary>An order as listed (without its lines).</summary>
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
}

/// <summary>An order with its lines.</summary>
public record MedicineOrderDto : MedicineOrderSummaryDto
{
    public IReadOnlyList<OrderItemDto> Items { get; init; } = [];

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
}

public record CreateOrderItemDto
{
    public int MedicineId { get; init; }
    public int Quantity { get; init; }
}

/// <summary>PATCH /orders/{id}/status</summary>
public record UpdateOrderStatusDto
{
    public OrderStatus Status { get; init; }
}

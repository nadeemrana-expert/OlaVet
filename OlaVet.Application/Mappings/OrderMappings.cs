// =============================================
// File: OlaVet.Application/Mappings/OrderMappings.cs
// =============================================

using OlaVet.Application.DTOs.Order;
using OlaVet.Domain.Entities;

namespace OlaVet.Application.Mappings;

public static class OrderMappings
{
    public static MedicineOrderSummaryDto ToSummaryDto(this MedicineOrder order) => new()
    {
        MedicineOrderId = order.MedicineOrderId,
        OrderDateTime = order.OrderDateTime,
        TotalAmount = order.TotalAmount,
        Status = order.Status.ToString(),
        DeliveryAddress = order.DeliveryAddress,
        DeliveredDate = order.DeliveredDate,
        Store = order.Store is null ? null : new OrderStoreDto { StoreId = order.Store.StoreId, StoreName = order.Store.StoreName },
        Owner = order.PetOwner is null ? null : new OrderOwnerDto { PetOwnerId = order.PetOwner.PetOwnerId, OwnerName = order.PetOwner.OwnerName },
        Items = order.MedicineOrderDetails
            .OrderBy(d => d.OrderDetailId)
            .Select(d => new OrderItemDto
            {
                OrderDetailId = d.OrderDetailId,
                MedicineId = d.MedicineId,
                MedicineName = d.Medicine?.MedicineName ?? string.Empty,
                Mg = d.Medicine?.MG,
                Quantity = d.Quantity,
                UnitPrice = d.UnitPrice,
                Subtotal = d.Subtotal,
            })
            .ToList(),
    };

    public static MedicineOrderDto ToDto(this MedicineOrder order)
    {
        var summary = order.ToSummaryDto();
        return new MedicineOrderDto
        {
            MedicineOrderId = summary.MedicineOrderId, OrderDateTime = summary.OrderDateTime,
            TotalAmount = summary.TotalAmount, Status = summary.Status, DeliveryAddress = summary.DeliveryAddress,
            DeliveredDate = summary.DeliveredDate, Store = summary.Store, Owner = summary.Owner,
            Items = summary.Items,
            Payment = order.StorePayment?.ToDto(),
            Review = order.StoreReview?.ToDto(),
        };
    }
}

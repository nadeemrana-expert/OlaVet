// =============================================
// File: OlaVet.Domain/Interfaces/IMedicineOrderRepository.cs
// =============================================

using OlaVet.Domain.Entities;

using OlaVet.Domain.Enums;
using OlaVet.Domain.Common;
namespace OlaVet.Domain.Interfaces;

/// <summary>Which orders to list. Unset (null) properties don't filter.</summary>
public sealed record MedicineOrderFilter
{
    public int? PetOwnerId { get; init; }
    public int? StoreId { get; init; }
    public IReadOnlyCollection<OrderStatus>? Statuses { get; init; }

    /// <summary>An order number, or part of the owner's, the store's or a medicine's name, in any case.</summary>
    public string? Search { get; init; }
}

public interface IMedicineOrderRepository : IRepository<MedicineOrder>
{
    /// <summary>
    /// Get order with all line items
    /// </summary>
    Task<MedicineOrder?> GetWithDetailsAsync(int orderId);

    /// <summary>A page of orders matching the filter, with store, owner and items.</summary>
    Task<PagedResult<MedicineOrder>> GetPagedAsync(MedicineOrderFilter filter, int page, int pageSize, bool newestFirst,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Get orders by owner
    /// </summary>
    Task<IEnumerable<MedicineOrder>> GetByOwnerIdAsync(int ownerId);

    /// <summary>
    /// Get pending orders
    /// </summary>
    Task<IEnumerable<MedicineOrder>> GetPendingOrdersAsync();

    /// <summary>
    /// Get orders by status
    /// </summary>
    Task<IEnumerable<MedicineOrder>> GetByStatusAsync(OrderStatus status);

    /// <summary>
    /// Calculate total revenue for date range
    /// </summary>
    Task<decimal> GetTotalRevenueAsync(DateTime startDate, DateTime endDate);
}

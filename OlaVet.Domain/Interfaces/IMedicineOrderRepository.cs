// =============================================
// File: OlaVet.Domain/Interfaces/IMedicineOrderRepository.cs
// =============================================

using OlaVet.Domain.Entities;

using OlaVet.Domain.Enums;
using OlaVet.Domain.Common;
namespace OlaVet.Domain.Interfaces;

public interface IMedicineOrderRepository : IRepository<MedicineOrder>
{
    /// <summary>
    /// Get order with all line items
    /// </summary>
    Task<MedicineOrder?> GetWithDetailsAsync(int orderId);

    /// <summary>
    /// A page of orders, newest first, with store and owner, optionally limited to one owner, one store and/or
    /// some statuses.
    /// </summary>
    Task<PagedResult<MedicineOrder>> GetPagedAsync(int page, int pageSize, int? petOwnerId, int? storeId,
        IReadOnlyCollection<OrderStatus>? statuses, CancellationToken cancellationToken = default);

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

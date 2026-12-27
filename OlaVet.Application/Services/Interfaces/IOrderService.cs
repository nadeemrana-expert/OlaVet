using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Order;
using OlaVet.Domain.Common;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>
/// Medicine orders. Pet owners see their own orders, store managers their store's orders, admins all of them.
/// </summary>
public interface IOrderService
{
    Task<Result<PagedResult<MedicineOrderSummaryDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default);
    Task<Result<MedicineOrderDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<IReadOnlyList<MedicineOrderSummaryDto>>> GetByOwnerAsync(int ownerId, CancellationToken ct = default);

    /// <summary>Orders waiting for the store (Pending or Confirmed), oldest first.</summary>
    Task<Result<IReadOnlyList<MedicineOrderSummaryDto>>> GetPendingAsync(CancellationToken ct = default);

    /// <summary>
    /// Places an order: checks the store sells every item in the requested quantity, copies today's prices onto
    /// the lines and computes the total. Stock is reserved when the store confirms the order.
    /// </summary>
    Task<Result<MedicineOrderDto>> CreateAsync(CreateOrderDto dto, CancellationToken ct = default);
}


// =============================================
// File: OlaVet.Infrastructure/Repositories/MedicineOrderRepository.cs
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;

using OlaVet.Domain.Enums;
using OlaVet.Domain.Common;
namespace OlaVet.Infrastructure.Repositories;

public class MedicineOrderRepository : Repository<MedicineOrder>, IMedicineOrderRepository
{
    public MedicineOrderRepository(OlaVetDbContext context) : base(context)
    {
    }

    public async Task<MedicineOrder?> GetWithDetailsAsync(int orderId)
    {
        return await _dbSet
            .Include(o => o.MedicineOrderDetails)
                .ThenInclude(d => d.Medicine)
            .Include(o => o.PetOwner)
            .Include(o => o.Store)
            .Include(o => o.StorePayment)
            .Include(o => o.StoreReview)
            .FirstOrDefaultAsync(o => o.MedicineOrderId == orderId);
    }

    public async Task<PagedResult<MedicineOrder>> GetPagedAsync(int page, int pageSize, int? petOwnerId, int? storeId,
        IReadOnlyCollection<OrderStatus>? statuses, CancellationToken cancellationToken = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = _dbSet.AsNoTracking()
            .Where(o => (petOwnerId == null || o.PetOwnerId == petOwnerId) &&
                        (storeId == null || o.StoreId == storeId) &&
                        (statuses == null || statuses.Contains(o.Status)));

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .Include(o => o.Store)
            .Include(o => o.PetOwner)
            .OrderByDescending(o => o.OrderDateTime)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<MedicineOrder>(items, total, page, pageSize);
    }

    public async Task<IEnumerable<MedicineOrder>> GetByOwnerIdAsync(int ownerId)
    {
        return await _dbSet
            .Include(o => o.Store)
            .Where(o => o.PetOwnerId == ownerId)
            .OrderByDescending(o => o.OrderDateTime)
            .ToListAsync();
    }

    public async Task<IEnumerable<MedicineOrder>> GetPendingOrdersAsync()
    {
        return await _dbSet
            .Include(o => o.PetOwner)
            .Include(o => o.Store)
            .Where(o => o.Status == OrderStatus.Pending || o.Status == OrderStatus.Confirmed)
            .OrderBy(o => o.OrderDateTime)
            .ToListAsync();
    }

    public async Task<IEnumerable<MedicineOrder>> GetByStatusAsync(OrderStatus status)
    {
        return await _dbSet
            .Include(o => o.PetOwner)
            .Include(o => o.Store)
            .Where(o => o.Status == status)
            .OrderByDescending(o => o.OrderDateTime)
            .ToListAsync();
    }

    public async Task<decimal> GetTotalRevenueAsync(DateTime startDate, DateTime endDate)
    {
        return await _dbSet
            .Where(o => o.OrderDateTime >= startDate &&
                       o.OrderDateTime <= endDate &&
                       o.Status == OrderStatus.Delivered)
            .SumAsync(o => o.TotalAmount);
    }
}

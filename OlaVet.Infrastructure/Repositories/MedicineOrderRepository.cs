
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

    public async Task<PagedResult<MedicineOrder>> GetPagedAsync(MedicineOrderFilter filter, int page, int pageSize,
        bool newestFirst, CancellationToken cancellationToken = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = _dbSet.AsNoTracking();
        if (filter.PetOwnerId is { } ownerId) query = query.Where(o => o.PetOwnerId == ownerId);
        if (filter.StoreId is { } storeId) query = query.Where(o => o.StoreId == storeId);
        if (filter.Statuses is { } statuses) query = query.Where(o => statuses.Contains(o.Status));
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var term = filter.Search.Trim().ToLower();
            int? number = int.TryParse(term.TrimStart('#'), out var parsed) ? parsed : null;
            query = query.Where(o => o.MedicineOrderId == number || o.PetOwner.OwnerName.ToLower().Contains(term) ||
                o.Store.StoreName.ToLower().Contains(term) ||
                o.MedicineOrderDetails.Any(d => d.Medicine.MedicineName.ToLower().Contains(term)));
        }

        var total = await query.CountAsync(cancellationToken);
        var ordered = newestFirst
            ? query.OrderByDescending(o => o.OrderDateTime).ThenByDescending(o => o.MedicineOrderId)
            : query.OrderBy(o => o.OrderDateTime).ThenBy(o => o.MedicineOrderId);
        var items = await ordered
            .Include(o => o.Store)
            .Include(o => o.PetOwner)
            .Include(o => o.MedicineOrderDetails).ThenInclude(d => d.Medicine)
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

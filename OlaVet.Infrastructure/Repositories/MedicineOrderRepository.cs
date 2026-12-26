
// =============================================
// File: OlaVet.Infrastructure/Repositories/MedicineOrderRepository.cs
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;

using OlaVet.Domain.Enums;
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
            .FirstOrDefaultAsync(o => o.MedicineOrderId == orderId);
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

// =============================================
// File: OlaVet.Infrastructure/Repositories/UserRepository.cs
// User repository implementation
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;

namespace OlaVet.Infrastructure.Repositories;

/// <summary>
/// Repository for user-related database operations
/// </summary>
public class UserRepository : IUserRepository
{
    private readonly OlaVetDbContext _context;
    
    public UserRepository(OlaVetDbContext context)
    {
        _context = context;
    }
    
    public async Task<ApplicationUser?> GetByIdAsync(int id)
    {
        return await _context.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
                    .ThenInclude(r => r.RolePermissions)
                        .ThenInclude(rp => rp.Permission)
            .FirstOrDefaultAsync(u => u.UserId == id && u.IsActive);
    }
    
    public async Task<ApplicationUser> AddAsync(ApplicationUser user)
    {
        await _context.Users.AddAsync(user);
        return user;
    }
    
    public void Update(ApplicationUser user)
    {
        _context.Users.Update(user);
    }
    
    public async Task<ApplicationUser?> GetByEmailAsync(string email)
    {
        return await _context.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
                    .ThenInclude(r => r.RolePermissions)
                        .ThenInclude(rp => rp.Permission)
            .Include(u => u.RefreshTokens)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == email.ToLower() && u.IsActive);
    }
    
    public async Task<ApplicationUser?> GetByIdWithRolesAsync(int userId)
    {
        return await _context.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
                    .ThenInclude(r => r.RolePermissions)
                        .ThenInclude(rp => rp.Permission)
            .FirstOrDefaultAsync(u => u.UserId == userId && u.IsActive);
    }
    
    public async Task<bool> EmailExistsAsync(string email)
    {
        return await _context.Users
            .AnyAsync(u => u.Email.ToLower() == email.ToLower());
    }
    
    public async Task<ApplicationUser?> GetByRefreshTokenHashAsync(string tokenHash)
    {
        // The unique index on refresh_tokens.token_hash makes this lookup cheap. Deactivated users can't refresh.
        return await WithRolesAndTokens()
            .FirstOrDefaultAsync(u => u.IsActive && u.RefreshTokens.Any(rt => rt.TokenHash == tokenHash));
    }

    public async Task<ApplicationUser?> GetByIdWithRefreshTokensAsync(int userId)
    {
        return await WithRolesAndTokens()
            .FirstOrDefaultAsync(u => u.UserId == userId && u.IsActive);
    }

    public Task<bool> IsVetLinkedAsync(int vetId) =>
        _context.Users.AnyAsync(u => u.VetId == vetId);

    public async Task<IReadOnlyList<ApplicationUser>> GetStaffAsync(CancellationToken cancellationToken = default) =>
        await Staff().AsNoTracking().OrderBy(u => u.LastName).ThenBy(u => u.FirstName).ThenBy(u => u.UserId).ToListAsync(cancellationToken);

    public Task<ApplicationUser?> GetStaffByIdAsync(int userId, CancellationToken cancellationToken = default) =>
        Staff().Include(u => u.RefreshTokens).FirstOrDefaultAsync(u => u.UserId == userId, cancellationToken);

    /// <summary>Accounts linked to a vet, lab or store. Admins and pet owners are linked to none of them.</summary>
    private IQueryable<ApplicationUser> Staff() => _context.Users
        .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
        .Include(u => u.Vet).Include(u => u.Lab).Include(u => u.Store)
        .Where(u => u.VetId != null || u.LabId != null || u.StoreId != null);

    private IQueryable<ApplicationUser> WithRolesAndTokens() => _context.Users
        .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
                .ThenInclude(r => r.RolePermissions)
                    .ThenInclude(rp => rp.Permission)
        .Include(u => u.RefreshTokens);
}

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

    private IQueryable<ApplicationUser> WithRolesAndTokens() => _context.Users
        .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
                .ThenInclude(r => r.RolePermissions)
                    .ThenInclude(rp => rp.Permission)
        .Include(u => u.RefreshTokens);
}

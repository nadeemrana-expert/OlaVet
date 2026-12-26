using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Entities;
using OlaVet.Infrastructure.Data;

namespace OlaVet.DataSeeder;

/// <summary>
/// Creates the first administrator. Idempotent: does nothing if an active admin already exists.
/// </summary>
public sealed class AdminSeeder(
    OlaVetDbContext db,
    IPasswordHasher passwordHasher,
    IOptions<SeedOptions> options,
    ILogger<AdminSeeder> logger)
{
    public async Task RunAsync()
    {
        var seed = options.Value;
        var adminRoleId = await db.Roles.Where(r => r.Name == RoleNames.Admin).Select(r => r.RoleId).SingleAsync();

        var adminExists = await db.UserRoles.AnyAsync(ur => ur.RoleId == adminRoleId && ur.User.IsActive);
        if (adminExists)
        {
            logger.LogInformation("An admin account already exists; skipping.");
            return;
        }

        if (string.IsNullOrWhiteSpace(seed.AdminEmail) || string.IsNullOrWhiteSpace(seed.AdminPassword))
        {
            throw new SeedConfigurationException(
                "Set Seed:AdminEmail and Seed:AdminPassword first, e.g.\n" +
                "  dotnet user-secrets set \"Seed:AdminEmail\" \"admin@example.com\" --project OlaVet.API\n" +
                "  dotnet user-secrets set \"Seed:AdminPassword\" \"<a strong password>\" --project OlaVet.API");
        }

        if (seed.AdminPassword.Length < 12)
        {
            throw new SeedConfigurationException("Seed:AdminPassword must be at least 12 characters.");
        }

        var admin = new ApplicationUser
        {
            Email = seed.AdminEmail.Trim(),
            PasswordHash = passwordHasher.HashPassword(seed.AdminPassword),
            FirstName = "System",
            LastName = "Administrator",
            EmailConfirmed = true,
            UserRoles = { new UserRole { RoleId = adminRoleId } },
        };

        db.Users.Add(admin);
        await db.SaveChangesAsync();
        logger.LogInformation("Created admin account {Email}.", admin.Email);
    }
}

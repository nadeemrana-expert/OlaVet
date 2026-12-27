using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using OlaVet.Application.Security;

namespace OlaVet.Tests.Integration;

/// <summary>The migrations, run against an empty PostgreSQL database exactly as a new environment would be.</summary>
public sealed class MigrationTests(PostgresDatabase database) : IClassFixture<PostgresDatabase>
{
    [PostgresFact]
    public async Task TheMigrations_BuildTheCurrentModel_OnAnEmptyDatabase()
    {
        await using var db = database.CreateContext();

        (await db.Database.GetPendingMigrationsAsync()).Should().BeEmpty();
        (await db.Database.GetAppliedMigrationsAsync()).Should().Equal(db.Database.GetMigrations());
        db.Database.HasPendingModelChanges().Should().BeFalse("every model change needs a migration");
    }

    [PostgresFact]
    public async Task RunningThemAgain_ChangesNothing()
    {
        await using var db = database.CreateContext();

        await db.Database.MigrateAsync();

        (await db.Database.GetAppliedMigrationsAsync()).Should().Equal(db.Database.GetMigrations());
    }

    [PostgresFact]
    public async Task TheyShipTheRolesAndPermissions_AsDefinedInCode()
    {
        await using var db = database.CreateContext();

        (await db.Roles.Select(r => r.Name).ToListAsync())
            .Should().BeEquivalentTo(RoleDefinitions.Roles.Select(r => r.Name));
        (await db.Permissions.Select(p => p.Name).ToListAsync())
            .Should().BeEquivalentTo(RoleDefinitions.AllPermissions.Select(p => p.Name));

        var matrix = await db.RolePermissions
            .Select(rp => new { Role = rp.Role.Name, Permission = rp.Permission.Name })
            .ToListAsync();
        foreach (var (role, permissions) in RoleDefinitions.PermissionsByRole)
        {
            matrix.Where(m => m.Role == role).Select(m => m.Permission)
                .Should().BeEquivalentTo(permissions, "role {0}'s permissions come from RoleDefinitions", role);
        }
    }
}

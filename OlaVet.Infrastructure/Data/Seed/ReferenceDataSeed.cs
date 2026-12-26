// =============================================
// File: OlaVet.Infrastructure/Data/Seed/ReferenceDataSeed.cs
// Static reference data, seeded through EF Core migrations (HasData).
// =============================================

using Microsoft.EntityFrameworkCore;
using OlaVet.Application.Security;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Entities.Lookups;

namespace OlaVet.Infrastructure.Data.Seed;

/// <summary>
/// Reference data the application can't run without: roles, permissions, the role-permission matrix and
/// medicine types. It is part of the schema's contract, so it ships in migrations and every environment
/// (local, CI, production) gets identical rows with identical ids.
/// <para>
/// Users and demo data are deliberately NOT here: they contain secrets (passwords) or vary by environment.
/// The OlaVet.DataSeeder tool creates those.
/// </para>
/// </summary>
public static class ReferenceDataSeed
{
    // HasData values must be deterministic: a DateTime.UtcNow here would make EF think the data changed
    // and generate a new migration every time.
    private static readonly DateTime SeededAt = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    public static void Apply(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Role>().HasData(RoleDefinitions.Roles.Select(r => new Role
        {
            RoleId = r.Id,
            Name = r.Name,
            Description = r.Description,
            CreatedDate = SeededAt,
            IsActive = true,
        }));

        modelBuilder.Entity<Permission>().HasData(RoleDefinitions.AllPermissions.Select(p => new Permission
        {
            PermissionId = p.Id,
            Name = p.Name,
            Description = p.Description,
            Category = p.Category,
            CreatedDate = SeededAt,
            IsActive = true,
        }));

        var roleIds = RoleDefinitions.Roles.ToDictionary(r => r.Name, r => r.Id);
        var permissionIds = RoleDefinitions.AllPermissions.ToDictionary(p => p.Name, p => p.Id);
        modelBuilder.Entity<RolePermission>().HasData(
            RoleDefinitions.PermissionsByRole.SelectMany(kv => kv.Value.Select(permission => new RolePermission
            {
                RoleId = roleIds[kv.Key],
                PermissionId = permissionIds[permission],
            })));

        modelBuilder.Entity<MedicineType>().HasData(
            MedicineTypes.Select((t, i) => new MedicineType
            {
                MedicineTypeId = i + 1,
                TypeName = t.Name,
                Description = t.Description,
                CreatedDate = SeededAt,
            }));
    }

    // Append only: the position in this list is the row id.
    private static readonly (string Name, string Description)[] MedicineTypes =
    [
        ("Tablet", "Solid oral dose"),
        ("Capsule", "Oral dose in a gelatin shell"),
        ("Syrup", "Liquid oral medicine"),
        ("Injection", "Administered by a vet with a syringe"),
        ("Ointment", "Topical cream or ointment"),
        ("Drops", "Eye or ear drops"),
        ("Bandage", "Dressings and wound care"),
        ("Supplement", "Nutritional supplements and vitamins"),
        ("Vaccine", "Preventive immunization"),
        ("Other", "Anything that doesn't fit the categories above"),
    ];
}

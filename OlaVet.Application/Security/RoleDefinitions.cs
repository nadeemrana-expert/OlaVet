// =============================================
// File: OlaVet.Application/Security/RoleDefinitions.cs
// The single source of truth for roles, permissions and which role has which permission.
// The database is seeded from this (see OlaVet.Infrastructure/Data/Seed/ReferenceDataSeed.cs),
// so the code's authorization checks and the data can't drift apart.
// =============================================

namespace OlaVet.Application.Security;

public sealed record RoleDefinition(int Id, string Name, string Description);

public sealed record PermissionDefinition(int Id, string Name, string Description, string Category);

public static class RoleDefinitions
{
    // Ids are fixed forever: they are referenced by seeded rows and by existing user-role assignments.
    // Add new roles/permissions with new ids; never renumber.

    public static readonly IReadOnlyList<RoleDefinition> Roles =
    [
        new(1, RoleNames.Admin, "Full system administrator"),
        new(2, RoleNames.Vet, "Veterinarian user"),
        new(3, RoleNames.PetOwner, "Pet owner / customer"),
        new(4, RoleNames.LabTechnician, "Laboratory technician"),
        new(5, RoleNames.StoreManager, "Store / pharmacy manager"),
    ];

    public static readonly IReadOnlyList<PermissionDefinition> AllPermissions =
    [
        new(1, Permissions.PetOwnersRead, "View pet owner profiles", "PetOwners"),
        new(2, Permissions.PetOwnersCreate, "Create pet owner profiles", "PetOwners"),
        new(3, Permissions.PetOwnersUpdate, "Update pet owner profiles", "PetOwners"),
        new(4, Permissions.PetOwnersDelete, "Delete pet owner profiles", "PetOwners"),

        new(5, Permissions.PetsRead, "View pet information", "Pets"),
        new(6, Permissions.PetsCreate, "Register new pets", "Pets"),
        new(7, Permissions.PetsUpdate, "Update pet information", "Pets"),
        new(8, Permissions.PetsDelete, "Remove pets", "Pets"),

        new(9, Permissions.VetsRead, "View vet profiles", "Vets"),
        new(10, Permissions.VetsCreate, "Create vet profiles", "Vets"),
        new(11, Permissions.VetsUpdate, "Update vet profiles", "Vets"),
        new(12, Permissions.VetsDelete, "Delete vet profiles", "Vets"),
        new(13, Permissions.VetsManage, "Full vet management", "Vets"),

        new(14, Permissions.AppointmentsRead, "View appointments", "Appointments"),
        new(15, Permissions.AppointmentsCreate, "Book appointments", "Appointments"),
        new(16, Permissions.AppointmentsUpdate, "Modify appointments", "Appointments"),
        new(17, Permissions.AppointmentsCancel, "Cancel appointments", "Appointments"),

        new(18, Permissions.OrdersRead, "View orders", "Orders"),
        new(19, Permissions.OrdersCreate, "Place orders", "Orders"),
        new(20, Permissions.OrdersUpdate, "Modify orders", "Orders"),
        new(21, Permissions.OrdersCancel, "Cancel orders", "Orders"),

        new(22, Permissions.ReviewsRead, "View reviews", "Reviews"),
        new(23, Permissions.ReviewsCreate, "Write reviews", "Reviews"),
        new(24, Permissions.ReviewsUpdate, "Edit own reviews", "Reviews"),
        new(25, Permissions.ReviewsDelete, "Delete reviews", "Reviews"),

        new(26, Permissions.LabsRead, "View lab information", "Labs"),
        new(27, Permissions.LabsCreate, "Create lab records", "Labs"),
        new(28, Permissions.LabsUpdate, "Update lab records", "Labs"),
        new(29, Permissions.LabsDelete, "Delete lab records", "Labs"),

        new(30, Permissions.StoresRead, "View store information", "Stores"),
        new(31, Permissions.StoresCreate, "Create store listings", "Stores"),
        new(32, Permissions.StoresUpdate, "Update store listings", "Stores"),
        new(33, Permissions.StoresDelete, "Delete store listings", "Stores"),

        new(34, Permissions.AdminFullAccess, "Full admin access - bypasses all checks", "Admin"),
        new(35, Permissions.AdminUserManagement, "User management", "Admin"),
        new(36, Permissions.AdminRoleManagement, "Role management", "Admin"),
        new(37, Permissions.AdminReports, "View reports and analytics", "Admin"),

        new(38, Permissions.RecordsRead, "View medical records", "MedicalRecords"),
        new(39, Permissions.RecordsCreate, "Write medical records", "MedicalRecords"),
        new(40, Permissions.RecordsUpdate, "Edit own medical records", "MedicalRecords"),
        new(41, Permissions.RecordsDelete, "Delete medical records", "MedicalRecords"),

        new(42, Permissions.CatalogueManage, "Manage the medicine and lab test catalogue", "Admin"),
    ];

    /// <summary>
    /// Which permissions each role grants. Admin is granted every permission. A permission opens an endpoint;
    /// which records it returns is decided by the service (CareScope: a vet sees their patients and clients, a lab
    /// technician their lab's). Don't grant a permission no endpoint uses: it reads as access that isn't there.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, string[]> PermissionsByRole = new Dictionary<string, string[]>
    {
        [RoleNames.Admin] = AllPermissions.Select(p => p.Name).ToArray(),

        [RoleNames.Vet] =
        [
            Permissions.VetsRead, Permissions.VetsUpdate,
            Permissions.PetOwnersRead, // their clients: owners of pets they have an appointment with
            Permissions.PetsRead,      // their patients
            Permissions.AppointmentsRead, Permissions.AppointmentsUpdate,
            Permissions.ReviewsRead,
            Permissions.LabsRead,
            // Of patients they have seen; clinical records are corrected, not deleted, so no RecordsDelete.
            Permissions.RecordsRead, Permissions.RecordsCreate, Permissions.RecordsUpdate,
        ],

        [RoleNames.PetOwner] =
        [
            Permissions.PetOwnersRead, Permissions.PetOwnersUpdate,
            Permissions.PetsRead, Permissions.PetsCreate, Permissions.PetsUpdate,
            Permissions.VetsRead,
            Permissions.AppointmentsRead, Permissions.AppointmentsCreate, Permissions.AppointmentsCancel,
            Permissions.OrdersRead, Permissions.OrdersCreate, Permissions.OrdersCancel,
            Permissions.ReviewsRead, Permissions.ReviewsCreate, Permissions.ReviewsUpdate,
            Permissions.LabsRead,
            Permissions.StoresRead,
            // Their own pets' records; they may edit and delete only the ones they wrote.
            Permissions.RecordsRead, Permissions.RecordsCreate, Permissions.RecordsUpdate, Permissions.RecordsDelete,
        ],

        [RoleNames.LabTechnician] =
        [
            Permissions.LabsRead, Permissions.LabsUpdate, // which tests their lab offers, and at what fee
            Permissions.PetsRead, // the pets booked at their lab
            Permissions.AppointmentsRead, Permissions.AppointmentsUpdate, // confirm and complete their lab's appointments
            Permissions.ReviewsRead,
        ],

        [RoleNames.StoreManager] =
        [
            Permissions.StoresRead, Permissions.StoresUpdate, // their pharmacy's stock and prices
            Permissions.OrdersRead, Permissions.OrdersUpdate,
            Permissions.ReviewsRead,
        ],
    };
}

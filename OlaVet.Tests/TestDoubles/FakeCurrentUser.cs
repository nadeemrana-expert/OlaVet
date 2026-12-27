using OlaVet.Application.Security;

namespace OlaVet.Tests.TestDoubles;

/// <summary>An <see cref="ICurrentUser"/> whose identity a test sets directly.</summary>
public sealed class FakeCurrentUser : ICurrentUser
{
    private readonly HashSet<string> _roles = [];

    public bool IsAuthenticated => true;
    public int UserId { get; init; } = 1;
    public int? PetOwnerId { get; init; }
    public int? VetId { get; init; }
    public int? LabId { get; init; }
    public int? StoreId { get; init; }

    public bool IsInRole(string role) => _roles.Contains(role);

    public static FakeCurrentUser Admin() => WithRole(new FakeCurrentUser(), RoleNames.Admin);
    public static FakeCurrentUser Vet(int vetId = 1) => WithRole(new FakeCurrentUser { VetId = vetId }, RoleNames.Vet);
    public static FakeCurrentUser Owner(int petOwnerId) => WithRole(new FakeCurrentUser { PetOwnerId = petOwnerId }, RoleNames.PetOwner);
    public static FakeCurrentUser LabTechnician(int? labId) => WithRole(new FakeCurrentUser { LabId = labId }, RoleNames.LabTechnician);
    public static FakeCurrentUser StoreManager(int? storeId) => WithRole(new FakeCurrentUser { StoreId = storeId }, RoleNames.StoreManager);

    /// <summary>A user in a role whose account isn't linked to a profile (no owner/vet/lab/store id).</summary>
    public static FakeCurrentUser Unlinked(string role) => WithRole(new FakeCurrentUser(), role);

    private static FakeCurrentUser WithRole(FakeCurrentUser user, string role)
    {
        user._roles.Add(role);
        return user;
    }
}

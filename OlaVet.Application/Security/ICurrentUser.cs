using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Security;

/// <summary>
/// The signed-in user, as the application layer sees it. Implemented in the API from the access token's claims,
/// so services can make resource-level decisions ("is this pet yours?") without depending on HTTP.
/// <para>
/// Two layers of authorization: the controller's <c>[HasPermission]</c> decides whether you may use an endpoint
/// at all; the service decides which records you may see or change.
/// </para>
/// </summary>
public interface ICurrentUser
{
    bool IsAuthenticated { get; }
    int UserId { get; }
    bool IsInRole(string role);

    int? PetOwnerId { get; }
    int? VetId { get; }
    int? LabId { get; }
    int? StoreId { get; }
}

public static class CurrentUserExtensions
{
    public static bool IsAdmin(this ICurrentUser user) => user.IsInRole(RoleNames.Admin);
    public static bool IsPetOwner(this ICurrentUser user) => user.IsInRole(RoleNames.PetOwner);

    /// <summary>
    /// True when the user is a pet owner acting on someone else's data. Staff (admin, vets, ...) aren't limited
    /// to their own records; their access is governed by permissions.
    /// </summary>
    public static bool IsOtherOwner(this ICurrentUser user, int petOwnerId) =>
        user.IsPetOwner() && !user.IsAdmin() && user.PetOwnerId != petOwnerId;

    /// <summary>True for an admin, or for the pet owner whose own account this is: wallets, payments, profile edits.</summary>
    public static bool IsSelfOrAdmin(this ICurrentUser user, int petOwnerId) =>
        user.IsAdmin() || (user.IsPetOwner() && user.PetOwnerId == petOwnerId);

    /// <summary>The pets and owners this user is connected to; see <see cref="CareScope"/>.</summary>
    public static CareScope ToCareScope(this ICurrentUser user) =>
        user.IsAdmin()
            ? CareScope.Everyone
            : new CareScope
            {
                PetOwnerId = user.IsPetOwner() ? user.PetOwnerId : null,
                VetId = user.IsInRole(RoleNames.Vet) ? user.VetId : null,
                LabId = user.IsInRole(RoleNames.LabTechnician) ? user.LabId : null,
            };
}

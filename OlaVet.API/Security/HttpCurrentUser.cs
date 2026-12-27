using System.Security.Claims;
using OlaVet.API.Extensions;
using OlaVet.Application.Security;

namespace OlaVet.API.Security;

/// <summary><see cref="ICurrentUser"/> backed by the current request's authenticated principal.</summary>
public sealed class HttpCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal Principal => accessor.HttpContext?.User ?? new ClaimsPrincipal();

    public bool IsAuthenticated => Principal.Identity?.IsAuthenticated == true;
    public int UserId => Principal.GetUserId();
    public bool IsInRole(string role) => Principal.IsInRole(role);

    public int? PetOwnerId => Principal.GetPetOwnerId();
    public int? VetId => Principal.GetVetId();
    public int? LabId => Principal.GetLabId();
    public int? StoreId => Principal.GetStoreId();
}

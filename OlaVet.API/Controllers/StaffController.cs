using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.Auth;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;

namespace OlaVet.API.Controllers;

/// <summary>Vet, lab technician and store manager accounts. New ones: POST /api/auth/create-staff-account.</summary>
[ApiController]
[Route("api/staff")]
[Authorize]
[HasPermission(Permissions.AdminUserManagement)]
public class StaffController(IStaffService staff) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<StaffAccountDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(CancellationToken ct) =>
        this.ToActionResult(await staff.GetAllAsync(ct));

    /// <summary>Deactivates or reactivates an account. Deactivating also ends its sessions.</summary>
    [HttpPatch("{id:int}")]
    [ProducesResponseType<StaffAccountDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, UpdateStaffAccountDto dto, CancellationToken ct) =>
        this.ToActionResult(await staff.SetActiveAsync(id, dto.IsActive, ct));
}

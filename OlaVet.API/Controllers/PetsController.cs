// =============================================
// File: OlaVet.API/Controllers/PetsController.cs
// HTTP endpoints for pets. Business rules and per-record access checks live in IPetService.
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.Pet;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;

namespace OlaVet.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PetsController(IPetService pets) : ControllerBase
{
    /// <summary>All pets for staff; a pet owner gets only their own (same paged shape either way).</summary>
    [HttpGet]
    [HasPermission(Permissions.PetsRead)]
    [ProducesResponseType<PagedResult<PetDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 10, CancellationToken ct = default) =>
        this.ToActionResult(await pets.GetPagedAsync(page, Math.Clamp(pageSize, 1, 100), ct));

    [HttpGet("{id:int}")]
    [HasPermission(Permissions.PetsRead)]
    [ProducesResponseType<PetDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(int id, CancellationToken ct) =>
        this.ToActionResult(await pets.GetByIdAsync(id, ct));

    [HttpGet("{id:int}/with-owner")]
    [HasPermission(Permissions.PetsRead)]
    [ProducesResponseType<PetWithOwnerDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetWithOwner(int id, CancellationToken ct) =>
        this.ToActionResult(await pets.GetWithOwnerAsync(id, ct));

    [HttpGet("{id:int}/medical-history")]
    [HasPermission(Permissions.PetsRead)]
    [ProducesResponseType<PetMedicalHistoryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetMedicalHistory(int id, CancellationToken ct) =>
        this.ToActionResult(await pets.GetMedicalHistoryAsync(id, ct));

    [HttpGet("owner/{ownerId:int}")]
    [HasPermission(Permissions.PetsRead)]
    [ProducesResponseType<IReadOnlyList<PetDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetByOwner(int ownerId, CancellationToken ct) =>
        this.ToActionResult(await pets.GetByOwnerAsync(ownerId, ct));

    [HttpGet("species/{species}")]
    [HasPermission(Permissions.PetsRead)]
    [ProducesResponseType<IReadOnlyList<PetDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBySpecies(string species, CancellationToken ct) =>
        this.ToActionResult(await pets.GetBySpeciesAsync(species, ct));

    [HttpGet("due-for-checkup")]
    [HasPermission(Permissions.PetsRead, Permissions.VetsRead)]
    [ProducesResponseType<IReadOnlyList<PetDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDueForCheckup([FromQuery] int daysThreshold = 180, CancellationToken ct = default) =>
        this.ToActionResult(await pets.GetDueForCheckupAsync(daysThreshold, ct));

    [HttpPost]
    [HasPermission(Permissions.PetsCreate)]
    [ProducesResponseType<PetDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Create(CreatePetDto dto, CancellationToken ct) =>
        this.ToActionResult(await pets.CreateAsync(dto, ct),
            pet => CreatedAtAction(nameof(GetById), new { id = pet.PetId }, pet));

    /// <summary>Replaces the pet's details.</summary>
    [HttpPut("{id:int}")]
    [HasPermission(Permissions.PetsUpdate)]
    [ProducesResponseType<PetDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, UpdatePetDto dto, CancellationToken ct) =>
        this.ToActionResult(await pets.UpdateAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    [HasPermission(Permissions.PetsDelete)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct) =>
        this.ToActionResult(await pets.DeleteAsync(id, ct));
}

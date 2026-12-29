// =============================================
// File: OlaVet.API/Controllers/VetsController.cs
// HTTP endpoints for vets. Rules live in IVetService.
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.DTOs.Vet;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;

namespace OlaVet.API.Controllers;

/// <summary>Anyone signed in can browse vets; creating, editing and deleting need the matching permission.</summary>
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class VetsController(IVetService vets) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<PagedResult<VetDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] VetListQuery query, CancellationToken ct) =>
        this.ToActionResult(await vets.GetPagedAsync(query, ct));

    /// <summary>What the listed vets specialize in: the choices for the <c>specialization</c> filter.</summary>
    [HttpGet("specializations")]
    [ProducesResponseType<IReadOnlyList<string>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSpecializations(CancellationToken ct) =>
        this.ToActionResult(await vets.GetSpecializationsAsync(ct));

    [HttpGet("{id:int}")]
    [ProducesResponseType<VetDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(int id, CancellationToken ct) =>
        this.ToActionResult(await vets.GetByIdAsync(id, ct));

    [HttpGet("{id:int}/details")]
    [ProducesResponseType<VetDetailsDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetDetails(int id, CancellationToken ct) =>
        this.ToActionResult(await vets.GetDetailsAsync(id, ct));

    /// <summary>All active vets with ratings (unpaged).</summary>
    [HttpGet("with-ratings")]
    [ProducesResponseType<IReadOnlyList<VetDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetWithRatings(CancellationToken ct) =>
        this.ToActionResult(await vets.GetAllAsync(ct));

    [HttpGet("top-rated")]
    [ProducesResponseType<IReadOnlyList<VetDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTopRated([FromQuery] int count = 10, CancellationToken ct = default) =>
        this.ToActionResult(await vets.GetTopRatedAsync(count, ct));

    [HttpGet("search")]
    [ProducesResponseType<IReadOnlyList<VetDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Search([FromQuery] string? term, CancellationToken ct) =>
        this.ToActionResult(await vets.SearchAsync(term ?? string.Empty, ct));

    [HttpGet("specialization/{specialization}")]
    [ProducesResponseType<IReadOnlyList<VetDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBySpecialization(string specialization, CancellationToken ct) =>
        this.ToActionResult(await vets.GetBySpecializationAsync(specialization, ct));

    /// <summary>Vets whose schedule covers <paramref name="dateTime"/> (send an ISO instant, e.g. 2026-01-05T05:00:00Z).</summary>
    [HttpGet("available")]
    [ProducesResponseType<IReadOnlyList<VetDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAvailable([FromQuery] DateTimeOffset dateTime, CancellationToken ct) =>
        this.ToActionResult(await vets.GetAvailableAsync(dateTime, ct));

    [HttpGet("{id:int}/reviews")]
    [ProducesResponseType<IReadOnlyList<ReviewDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetReviews(int id, CancellationToken ct) =>
        this.ToActionResult(await vets.GetReviewsAsync(id, ct));

    [HttpGet("{id:int}/rating-distribution")]
    [ProducesResponseType<RatingDistributionDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRatingDistribution(int id, CancellationToken ct) =>
        this.ToActionResult(await vets.GetRatingDistributionAsync(id, ct));

    [HttpPost]
    [HasPermission(Permissions.VetsCreate)]
    [ProducesResponseType<VetDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(CreateVetDto dto, CancellationToken ct) =>
        this.ToActionResult(await vets.CreateAsync(dto, ct), vet => CreatedAtAction(nameof(GetById), new { id = vet.VetId }, vet));

    /// <summary>Replaces the vet's profile. A vet may only edit their own.</summary>
    /// <summary>Replaces the vet's weekly hours (the vet themselves or an admin). Times are clinic local time.</summary>
    [HttpPut("{id:int}/availability")]
    [HasPermission(Permissions.VetsUpdate)]
    [ProducesResponseType<IReadOnlyList<AvailabilityDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> ReplaceAvailability(int id, ReplaceAvailabilityDto dto, CancellationToken ct) =>
        this.ToActionResult(await vets.ReplaceAvailabilityAsync(id, dto, ct));

    [HttpPut("{id:int}")]
    [HasPermission(Permissions.VetsUpdate)]
    [ProducesResponseType<VetDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, UpdateVetDto dto, CancellationToken ct) =>
        this.ToActionResult(await vets.UpdateAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    [HasPermission(Permissions.VetsDelete)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct) =>
        this.ToActionResult(await vets.DeleteAsync(id, ct));
}

// =============================================
// File: OlaVet.API/Controllers/LabsController.cs
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.Lab;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;

namespace OlaVet.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class LabsController(ILabService labs) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<PagedResult<LabDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 10, CancellationToken ct = default) =>
        this.ToActionResult(await labs.GetPagedAsync(page, Math.Clamp(pageSize, 1, 100), ct));

    [HttpGet("{id:int}")]
    [ProducesResponseType<LabDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(int id, CancellationToken ct) =>
        this.ToActionResult(await labs.GetByIdAsync(id, ct));

    [HttpPost]
    [HasPermission(Permissions.LabsCreate)]
    [ProducesResponseType<LabDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(SaveLabDto dto, CancellationToken ct) =>
        this.ToActionResult(await labs.CreateAsync(dto, ct), lab => CreatedAtAction(nameof(GetById), new { id = lab.LabId }, lab));

    /// <summary>Changes the lab's details (admins). Its tests and fees: test-settings.</summary>
    [HttpPut("{id:int}")]
    [HasPermission(Permissions.LabsUpdate)]
    [ProducesResponseType<LabDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(int id, SaveLabDto dto, CancellationToken ct) =>
        this.ToActionResult(await labs.UpdateAsync(id, dto, ct));

    /// <summary>Closes or reopens the lab (admins). Closed, it takes no new visits; those already paid for stay.</summary>
    [HttpPatch("{id:int}")]
    [HasPermission(Permissions.LabsUpdate)]
    [ProducesResponseType<LabDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetActive(int id, SetLabActiveDto dto, CancellationToken ct) =>
        this.ToActionResult(await labs.SetActiveAsync(id, dto.IsActive, ct));

    /// <summary>The lab with recent appointments: all for admins and the lab's technicians, only yours for a pet owner.</summary>
    [HttpGet("{id:int}/appointments")]
    [ProducesResponseType<LabDetailsDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetWithAppointments(int id, CancellationToken ct) =>
        this.ToActionResult(await labs.GetDetailsAsync(id, ct));

    [HttpGet("with-ratings")]
    [ProducesResponseType<IReadOnlyList<LabDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetWithRatings(CancellationToken ct) =>
        this.ToActionResult(await labs.GetAllAsync(ct));

    [HttpGet("top-rated")]
    [ProducesResponseType<IReadOnlyList<LabDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTopRated([FromQuery] int count = 10, CancellationToken ct = default) =>
        this.ToActionResult(await labs.GetTopRatedAsync(count, ct));

    [HttpGet("search")]
    [ProducesResponseType<IReadOnlyList<LabDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Search([FromQuery] string? term, CancellationToken ct) =>
        this.ToActionResult(await labs.SearchAsync(term ?? string.Empty, ct));

    [HttpGet("specialization/{specialization}")]
    [ProducesResponseType<IReadOnlyList<LabDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBySpecialization(string specialization, CancellationToken ct) =>
        this.ToActionResult(await labs.GetBySpecializationAsync(specialization, ct));

    /// <summary>The test catalogue at list prices.</summary>
    [HttpGet("tests")]
    [ProducesResponseType<IReadOnlyList<LabTestDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTests(CancellationToken ct) =>
        this.ToActionResult(await labs.GetTestsAsync(labId: null, ct));

    /// <summary>The tests this lab offers, at its prices (its discount applied).</summary>
    [HttpGet("{id:int}/tests")]
    [ProducesResponseType<IReadOnlyList<LabTestDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetLabTests(int id, CancellationToken ct) =>
        this.ToActionResult(await labs.GetTestsAsync(id, ct));

    /// <summary>The whole catalogue with what this lab offers and charges. For its technicians and admins.</summary>
    [HttpGet("{id:int}/test-settings")]
    [HasPermission(Permissions.LabsUpdate)]
    [ProducesResponseType<IReadOnlyList<LabTestSettingDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetTestSettings(int id, CancellationToken ct) =>
        this.ToActionResult(await labs.GetTestSettingsAsync(id, ct));

    /// <summary>Whether the lab offers a test, and at what fee. Existing bookings keep their fee.</summary>
    [HttpPut("{id:int}/test-settings/{testId:int}")]
    [HasPermission(Permissions.LabsUpdate)]
    [ProducesResponseType<LabTestSettingDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateTestSetting(int id, int testId, UpdateLabTestSettingDto dto, CancellationToken ct) =>
        this.ToActionResult(await labs.UpdateTestSettingAsync(id, testId, dto, ct));

    [HttpGet("{id:int}/reviews")]
    [ProducesResponseType<IReadOnlyList<ReviewDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetReviews(int id, CancellationToken ct) =>
        this.ToActionResult(await labs.GetReviewsAsync(id, ct));

    [HttpGet("{id:int}/rating-distribution")]
    [ProducesResponseType<RatingDistributionDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRatingDistribution(int id, CancellationToken ct) =>
        this.ToActionResult(await labs.GetRatingDistributionAsync(id, ct));
}

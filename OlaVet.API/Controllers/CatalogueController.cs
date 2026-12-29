using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.Catalogue;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;

namespace OlaVet.API.Controllers;

/// <summary>The medicines and lab tests every pharmacy and lab chooses from. Admins only.</summary>
[ApiController]
[Route("api/catalogue")]
[Authorize]
[HasPermission(Permissions.CatalogueManage)]
public class CatalogueController(ICatalogueService catalogue) : ControllerBase
{
    [HttpGet("medicines")]
    [ProducesResponseType<PagedResult<MedicineDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMedicines([FromQuery] int page = 1, [FromQuery] int pageSize = 10, [FromQuery] string? search = null,
        [FromQuery] bool includeRetired = false, CancellationToken ct = default) =>
        this.ToActionResult(await catalogue.GetMedicinesAsync(page, Math.Clamp(pageSize, 1, 100), search, includeRetired, ct));

    [HttpGet("medicines/{id:int}")]
    [ProducesResponseType<MedicineDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetMedicine(int id, CancellationToken ct) =>
        this.ToActionResult(await catalogue.GetMedicineAsync(id, ct));

    [HttpPost("medicines")]
    [ProducesResponseType<MedicineDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateMedicine(SaveMedicineDto dto, CancellationToken ct) =>
        this.ToActionResult(await catalogue.CreateMedicineAsync(dto, ct), x => CreatedAtAction(nameof(GetMedicine), new { id = x.MedicineId }, x));

    /// <summary>Replaces every field; <c>isActive: false</c> retires it.</summary>
    [HttpPut("medicines/{id:int}")]
    [ProducesResponseType<MedicineDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateMedicine(int id, SaveMedicineDto dto, CancellationToken ct) =>
        this.ToActionResult(await catalogue.UpdateMedicineAsync(id, dto, ct));

    [HttpGet("medicine-types")]
    [ProducesResponseType<IReadOnlyList<MedicineTypeDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMedicineTypes(CancellationToken ct) =>
        this.ToActionResult(await catalogue.GetMedicineTypesAsync(ct));

    [HttpGet("lab-tests")]
    [ProducesResponseType<PagedResult<CatalogueTestDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLabTests([FromQuery] int page = 1, [FromQuery] int pageSize = 10, [FromQuery] string? search = null,
        [FromQuery] bool includeRetired = false, CancellationToken ct = default) =>
        this.ToActionResult(await catalogue.GetLabTestsAsync(page, Math.Clamp(pageSize, 1, 100), search, includeRetired, ct));

    [HttpGet("lab-tests/{id:int}")]
    [ProducesResponseType<CatalogueTestDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetLabTest(int id, CancellationToken ct) =>
        this.ToActionResult(await catalogue.GetLabTestAsync(id, ct));

    [HttpPost("lab-tests")]
    [ProducesResponseType<CatalogueTestDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateLabTest(SaveLabTestDto dto, CancellationToken ct) =>
        this.ToActionResult(await catalogue.CreateLabTestAsync(dto, ct), x => CreatedAtAction(nameof(GetLabTest), new { id = x.LabTestId }, x));

    /// <summary>Replaces every field; <c>isActive: false</c> retires it.</summary>
    [HttpPut("lab-tests/{id:int}")]
    [ProducesResponseType<CatalogueTestDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateLabTest(int id, SaveLabTestDto dto, CancellationToken ct) =>
        this.ToActionResult(await catalogue.UpdateLabTestAsync(id, dto, ct));
}

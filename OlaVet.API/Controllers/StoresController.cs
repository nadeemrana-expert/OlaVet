// =============================================
// File: OlaVet.API/Controllers/StoresController.cs
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.DTOs.Store;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;

namespace OlaVet.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class StoresController(IStoreService stores) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<PagedResult<StoreDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 10, CancellationToken ct = default) =>
        this.ToActionResult(await stores.GetPagedAsync(page, Math.Clamp(pageSize, 1, 100), ct));

    [HttpGet("{id:int}")]
    [ProducesResponseType<StoreDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(int id, CancellationToken ct) =>
        this.ToActionResult(await stores.GetByIdAsync(id, ct));

    [HttpPost]
    [HasPermission(Permissions.StoresCreate)]
    [ProducesResponseType<StoreDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(SaveStoreDto dto, CancellationToken ct) =>
        this.ToActionResult(await stores.CreateAsync(dto, ct), store => CreatedAtAction(nameof(GetById), new { id = store.StoreId }, store));

    /// <summary>Changes the pharmacy's details (admins). Its stock and prices: inventory.</summary>
    [HttpPut("{id:int}")]
    [HasPermission(Permissions.StoresUpdate)]
    [ProducesResponseType<StoreDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(int id, SaveStoreDto dto, CancellationToken ct) =>
        this.ToActionResult(await stores.UpdateAsync(id, dto, ct));

    /// <summary>Closes or reopens the pharmacy (admins). Closed, it takes no new orders; those already paid for stay.</summary>
    [HttpPatch("{id:int}")]
    [HasPermission(Permissions.StoresUpdate)]
    [ProducesResponseType<StoreDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetActive(int id, SetStoreActiveDto dto, CancellationToken ct) =>
        this.ToActionResult(await stores.SetActiveAsync(id, dto.IsActive, ct));

    [HttpGet("{id:int}/inventory")]
    [ProducesResponseType<StoreWithInventoryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetWithInventory(int id, CancellationToken ct) =>
        this.ToActionResult(await stores.GetWithInventoryAsync(id, ct));

    /// <summary>Catalogue medicines the store doesn't stock yet, by name. For its manager and admins.</summary>
    [HttpGet("{id:int}/medicines-to-add")]
    [HasPermission(Permissions.StoresUpdate)]
    [ProducesResponseType<IReadOnlyList<MedicineOptionDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetMedicinesToAdd(int id, [FromQuery] string? search, CancellationToken ct) =>
        this.ToActionResult(await stores.GetMedicinesToAddAsync(id, search, ct));

    /// <summary>
    /// Sets the stock and price of one medicine, adding it if it's new to the store. For its manager and admins.
    /// 409 when the stock changed since <c>expectedQuantity</c> was read.
    /// </summary>
    [HttpPut("{id:int}/inventory/{medicineId:int}")]
    [HasPermission(Permissions.StoresUpdate)]
    [ProducesResponseType<InventoryItemDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateInventory(int id, int medicineId, UpdateInventoryDto dto, CancellationToken ct) =>
        this.ToActionResult(await stores.UpdateInventoryAsync(id, medicineId, dto, ct));

    [HttpGet("with-ratings")]
    [ProducesResponseType<IReadOnlyList<StoreDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetWithRatings(CancellationToken ct) =>
        this.ToActionResult(await stores.GetAllAsync(ct));

    [HttpGet("top-rated")]
    [ProducesResponseType<IReadOnlyList<StoreDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTopRated([FromQuery] int count = 10, CancellationToken ct = default) =>
        this.ToActionResult(await stores.GetTopRatedAsync(count, ct));

    [HttpGet("search")]
    [ProducesResponseType<IReadOnlyList<StoreDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Search([FromQuery] string? term, CancellationToken ct) =>
        this.ToActionResult(await stores.SearchAsync(term ?? string.Empty, ct));

    [HttpGet("with-medicine/{medicineId:int}")]
    [ProducesResponseType<IReadOnlyList<StoreDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetWithMedicine(int medicineId, CancellationToken ct) =>
        this.ToActionResult(await stores.GetWithMedicineAsync(medicineId, ct));

    /// <summary>Stores open now, by local opening hours.</summary>
    [HttpGet("open")]
    [ProducesResponseType<IReadOnlyList<StoreDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOpen(CancellationToken ct) =>
        this.ToActionResult(await stores.GetOpenNowAsync(ct));

    [HttpGet("{id:int}/reviews")]
    [ProducesResponseType<IReadOnlyList<ReviewDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetReviews(int id, CancellationToken ct) =>
        this.ToActionResult(await stores.GetReviewsAsync(id, ct));
}

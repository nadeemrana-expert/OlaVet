// =============================================
// File: OlaVet.API/Controllers/StoresController.cs
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlaVet.API.Extensions;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.DTOs.Store;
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

    [HttpGet("{id:int}/inventory")]
    [ProducesResponseType<StoreWithInventoryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetWithInventory(int id, CancellationToken ct) =>
        this.ToActionResult(await stores.GetWithInventoryAsync(id, ct));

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

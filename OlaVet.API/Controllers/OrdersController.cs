// =============================================
// File: OlaVet.API/Controllers/OrdersController.cs
// Medicine orders. Who sees which orders is decided in IOrderService.
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.Order;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Enums;

namespace OlaVet.API.Controllers;

[ApiController]
[Route("api/orders")]
[Authorize]
public class OrdersController(IOrderService orders, IReviewService reviews) : ControllerBase
{
    /// <summary>
    /// Your orders (pet owner), your store's orders (store manager) or all orders (admin). <c>open</c> picks those
    /// still to be delivered or the finished ones.
    /// </summary>
    [HttpGet]
    [HasPermission(Permissions.OrdersRead)]
    [ProducesResponseType<PagedResult<MedicineOrderSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] OrderListQuery query, CancellationToken ct) =>
        this.ToActionResult(await orders.GetPagedAsync(query, ct));

    [HttpGet("{id:int}")]
    [HasPermission(Permissions.OrdersRead)]
    [ProducesResponseType<MedicineOrderDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(int id, CancellationToken ct) =>
        this.ToActionResult(await orders.GetByIdAsync(id, ct));

    [HttpGet("owner/{ownerId:int}")]
    [HasPermission(Permissions.OrdersRead)]
    [ProducesResponseType<IReadOnlyList<MedicineOrderSummaryDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetByOwner(int ownerId, CancellationToken ct) =>
        this.ToActionResult(await orders.GetByOwnerAsync(ownerId, ct));

    /// <summary>Orders waiting for the store, oldest first.</summary>
    [HttpGet("pending")]
    [HasPermission(Permissions.OrdersRead)]
    [ProducesResponseType<IReadOnlyList<MedicineOrderSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPending(CancellationToken ct) =>
        this.ToActionResult(await orders.GetPendingAsync(ct));

    [HttpPost]
    [HasPermission(Permissions.OrdersCreate)]
    [ProducesResponseType<MedicineOrderDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Create(CreateOrderDto dto, CancellationToken ct) =>
        this.ToActionResult(await orders.CreateAsync(dto, ct),
            order => CreatedAtAction(nameof(GetById), new { id = order.MedicineOrderId }, order));

    /// <summary>
    /// Confirm, dispatch or deliver (the store or an admin), or cancel (the store, or the owner while it's
    /// pending). Cancelling refunds the payment and returns the stock.
    /// </summary>
    [HttpPatch("{id:int}/status")]
    [HasPermission(Permissions.OrdersUpdate, Permissions.OrdersCancel)]
    [ProducesResponseType<MedicineOrderDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ChangeStatus(int id, UpdateOrderStatusDto dto, CancellationToken ct) =>
        this.ToActionResult(await orders.ChangeStatusAsync(id, dto, ct));

    // ---------------------------------------------------------------- Order review (the owner, once it's delivered)

    [HttpPost("{id:int}/review")]
    [HasPermission(Permissions.ReviewsCreate)]
    [ProducesResponseType<ReviewDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateOrderReview(int id, SaveReviewDto dto, CancellationToken ct) =>
        this.ToActionResult(await reviews.CreateAsync(ReviewTarget.Store, id, dto, ct), r => StatusCode(StatusCodes.Status201Created, r));

    [HttpPut("{id:int}/review")]
    [HasPermission(Permissions.ReviewsUpdate)]
    [ProducesResponseType<ReviewDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateOrderReview(int id, SaveReviewDto dto, CancellationToken ct) =>
        this.ToActionResult(await reviews.UpdateAsync(ReviewTarget.Store, id, dto, ct));

    /// <summary>The owner, or an admin moderating.</summary>
    [HttpDelete("{id:int}/review")]
    [HasPermission(Permissions.ReviewsUpdate, Permissions.ReviewsDelete)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteOrderReview(int id, CancellationToken ct) =>
        this.ToActionResult(await reviews.DeleteAsync(ReviewTarget.Store, id, ct));
}

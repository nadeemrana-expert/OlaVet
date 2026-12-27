// =============================================
// File: OlaVet.API/Controllers/PetOwnersController.cs
// HTTP endpoints for pet-owner profiles. Rules and per-record access checks live in IPetOwnerService.
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.Payment;
using OlaVet.Application.DTOs.PetOwner;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;

namespace OlaVet.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PetOwnersController(IPetOwnerService owners) : ControllerBase
{
    [HttpGet]
    [HasPermission(Permissions.PetOwnersRead, Permissions.VetsRead)]
    [ProducesResponseType<PagedResult<PetOwnerDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 10, CancellationToken ct = default) =>
        this.ToActionResult(await owners.GetPagedAsync(page, Math.Clamp(pageSize, 1, 100), ct));

    [HttpGet("{id:int}")]
    [HasPermission(Permissions.PetOwnersRead)]
    [ProducesResponseType<PetOwnerDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(int id, CancellationToken ct) =>
        this.ToActionResult(await owners.GetByIdAsync(id, ct));

    [HttpGet("{id:int}/with-pets")]
    [HasPermission(Permissions.PetOwnersRead)]
    [ProducesResponseType<PetOwnerWithPetsDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetWithPets(int id, CancellationToken ct) =>
        this.ToActionResult(await owners.GetWithPetsAsync(id, ct));

    [HttpGet("search")]
    [HasPermission(Permissions.PetOwnersRead, Permissions.VetsRead)]
    [ProducesResponseType<IReadOnlyList<PetOwnerDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Search([FromQuery] string term, CancellationToken ct) =>
        this.ToActionResult(await owners.SearchAsync(term, ct));

    [HttpPost]
    [HasPermission(Permissions.PetOwnersCreate)]
    [ProducesResponseType<PetOwnerDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(CreatePetOwnerDto dto, CancellationToken ct) =>
        this.ToActionResult(await owners.CreateAsync(dto, ct),
            owner => CreatedAtAction(nameof(GetById), new { id = owner.PetOwnerId }, owner));

    /// <summary>Replaces the owner's details.</summary>
    [HttpPut("{id:int}")]
    [HasPermission(Permissions.PetOwnersUpdate)]
    [ProducesResponseType<PetOwnerDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(int id, UpdatePetOwnerDto dto, CancellationToken ct) =>
        this.ToActionResult(await owners.UpdateAsync(id, dto, ct));

    /// <summary>Admin only: a manual wallet top-up, recorded in the wallet ledger.</summary>
    [HttpPost("{id:int}/add-funds")]
    [Authorize(Roles = RoleNames.Admin)]
    [ProducesResponseType<WalletBalanceDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> AddFunds(int id, AddFundsDto dto, CancellationToken ct) =>
        this.ToActionResult(await owners.AddFundsAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    [HasPermission(Permissions.PetOwnersDelete)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct) =>
        this.ToActionResult(await owners.DeleteAsync(id, ct));

    [HttpGet("{id:int}/payment-summary")]
    [HasPermission(Permissions.PetOwnersRead)]
    [ProducesResponseType<OwnerPaymentSummaryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetPaymentSummary(int id, CancellationToken ct) =>
        this.ToActionResult(await owners.GetPaymentSummaryAsync(id, ct));

    /// <summary>The wallet ledger (top-ups, payments, refunds), newest first. The owner or an admin.</summary>
    [HttpGet("{id:int}/wallet-transactions")]
    [HasPermission(Permissions.PetOwnersRead)]
    [ProducesResponseType<PagedResult<WalletTransactionDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetWalletTransactions(int id, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default) =>
        this.ToActionResult(await owners.GetWalletTransactionsAsync(id, page, pageSize, ct));
}

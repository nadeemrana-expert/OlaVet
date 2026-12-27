// =============================================
// File: OlaVet.API/Controllers/DashboardController.cs
// Dashboard statistics. Scoping to the caller and the clinic's local days live in IDashboardService.
// =============================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlaVet.API.Extensions;
using OlaVet.API.Security;
using OlaVet.Application.DTOs.Dashboard;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;

namespace OlaVet.API.Controllers;

[ApiController]
[Route("api/dashboard")]
[Authorize]
public class DashboardController(IDashboardService dashboard) : ControllerBase
{
    /// <summary>The caller's headline numbers; the fields depend on the role.</summary>
    [HttpGet("stats")]
    [ProducesResponseType<DashboardStatsDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetStats(CancellationToken ct) =>
        this.ToActionResult(await dashboard.GetStatsAsync(ct));

    /// <summary>Payment totals for local dates startDate..endDate inclusive (default: the last 30 days).</summary>
    [HttpGet("payments")]
    [HasPermission(Permissions.AdminFullAccess)]
    [ProducesResponseType<PaymentStatsDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPaymentStats([FromQuery] DateOnly? startDate, [FromQuery] DateOnly? endDate, CancellationToken ct) =>
        this.ToActionResult(await dashboard.GetPaymentStatsAsync(startDate, endDate, ct));

    [HttpGet("recent-reviews")]
    [ProducesResponseType<IReadOnlyList<RecentReviewDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRecentReviews([FromQuery] int count = 10, CancellationToken ct = default) =>
        this.ToActionResult(await dashboard.GetRecentReviewsAsync(count, ct));

    /// <summary>Appointment counts within the caller's scope.</summary>
    [HttpGet("appointments")]
    [ProducesResponseType<AppointmentStatsDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAppointmentStats(CancellationToken ct) =>
        this.ToActionResult(await dashboard.GetAppointmentStatsAsync(ct));

    [HttpGet("top-performers")]
    [HasPermission(Permissions.AdminFullAccess, Permissions.AdminReports)]
    [ProducesResponseType<TopPerformersDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTopPerformers([FromQuery] int count = 5, CancellationToken ct = default) =>
        this.ToActionResult(await dashboard.GetTopPerformersAsync(count, ct));

    [HttpGet("species-distribution")]
    [HasPermission(Permissions.AdminFullAccess, Permissions.PetsRead)]
    [ProducesResponseType<IReadOnlyList<SpeciesCountDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSpeciesDistribution(CancellationToken ct) =>
        this.ToActionResult(await dashboard.GetSpeciesDistributionAsync(ct));

    /// <summary>Revenue per local day, oldest first, with every day of the range present.</summary>
    [HttpGet("revenue-trend")]
    [HasPermission(Permissions.AdminFullAccess)]
    [ProducesResponseType<IReadOnlyList<RevenueDayDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRevenueTrend([FromQuery] int days = 30, CancellationToken ct = default) =>
        this.ToActionResult(await dashboard.GetRevenueTrendAsync(days, ct));
}

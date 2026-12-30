// File: OlaVet.Application/DTOs/Appointment/AppointmentListQuery.cs
// What the appointment lists take in the query string.

using OlaVet.Domain.Enums;

namespace OlaVet.Application.DTOs.Appointment;

/// <summary>
/// Which part of a list of appointments. Every appointment is either <see cref="Upcoming"/> or <see cref="History"/>.
/// </summary>
public enum AppointmentPeriod
{
    /// <summary>
    /// Still to happen: pending or confirmed, today (all of it) or later. For an owner, until an hour after it began.
    /// Soonest first.
    /// </summary>
    Upcoming,

    /// <summary>The rest: over, called off, or from an earlier day. Newest first.</summary>
    History,

    /// <summary>
    /// An agenda: all of today, with the visits that are done, and everything ahead. What was called off is left out.
    /// Soonest first.
    /// </summary>
    FromToday,
}

/// <summary>GET /appointments/lab. Everything is optional; without <see cref="When"/> it's all of them, newest first.</summary>
public record AppointmentListQuery
{
    public int Page { get; init; } = 1;

    /// <summary>1 to 100.</summary>
    public int PageSize { get; init; } = 10;

    public AppointmentPeriod? When { get; init; }
    public AppointmentStatus? Status { get; init; }
    public int? PetId { get; init; }

    /// <summary>Part of the pet's, the owner's, or the vet's or lab's name, in any case.</summary>
    public string? Search { get; init; }
}

/// <summary>GET /appointments/vet</summary>
public record VetAppointmentListQuery : AppointmentListQuery
{
    public int? VetId { get; init; }
}

// =============================================
// File: OlaVet.Domain/Interfaces/AppointmentFilters.cs
// Query filters for appointments. Unset (null) properties don't filter.
// =============================================

using OlaVet.Domain.Enums;

namespace OlaVet.Domain.Interfaces;

public sealed record VetAppointmentFilter
{
    public int? PetOwnerId { get; init; }
    public int? VetId { get; init; }
    public int? PetId { get; init; }

    /// <summary>Appointments at or after this UTC instant.</summary>
    public DateTime? FromUtc { get; init; }

    /// <summary>Appointments before this UTC instant.</summary>
    public DateTime? ToUtc { get; init; }

    public IReadOnlyCollection<AppointmentStatus>? Statuses { get; init; }

    /// <summary>Only those still to happen: pending or confirmed, at or after this UTC instant.</summary>
    public DateTime? UpcomingFromUtc { get; init; }

    /// <summary>Only the others: before this UTC instant, or no longer going ahead.</summary>
    public DateTime? HistoryBeforeUtc { get; init; }

    /// <summary>Part of the pet's, the owner's or the vet's name, in any case.</summary>
    public string? Search { get; init; }
}

public sealed record LabAppointmentFilter
{
    public int? PetOwnerId { get; init; }
    public int? LabId { get; init; }
    public int? PetId { get; init; }

    /// <summary>Only appointments for pets this vet has had an appointment with (their patients).</summary>
    public int? TreatedByVetId { get; init; }

    public DateTime? FromUtc { get; init; }
    public DateTime? ToUtc { get; init; }
    public IReadOnlyCollection<AppointmentStatus>? Statuses { get; init; }

    /// <summary>Only those still to happen: pending or confirmed, at or after this UTC instant.</summary>
    public DateTime? UpcomingFromUtc { get; init; }

    /// <summary>Only the others: before this UTC instant, or no longer going ahead.</summary>
    public DateTime? HistoryBeforeUtc { get; init; }

    /// <summary>Part of the pet's, the owner's or the lab's name, in any case.</summary>
    public string? Search { get; init; }
}

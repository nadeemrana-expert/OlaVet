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
}

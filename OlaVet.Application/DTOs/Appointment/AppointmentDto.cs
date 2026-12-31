// =============================================
// File: OlaVet.Application/DTOs/Appointment/AppointmentDto.cs
// DTOs for vet and lab appointments. Instants are UTC (serialized with a trailing "Z").
// =============================================

using OlaVet.Application.DTOs.Files;
using OlaVet.Application.DTOs.Payment;
using OlaVet.Application.DTOs.Review;
using OlaVet.Domain.Enums;

namespace OlaVet.Application.DTOs.Appointment;

/// <summary>A vet appointment, flat so lists and the detail page read the same fields.</summary>
public record VetAppointmentDto
{
    public int VetAppointmentId { get; init; }
    public DateTime AppointmentDateTime { get; init; }
    public string AppointmentType { get; init; } = string.Empty;
    public string Status { get; init; } = string.Empty;
    public string? Reason { get; init; }
    public string? Notes { get; init; }

    public int PetId { get; init; }
    public string PetName { get; init; } = string.Empty;
    public string PetSpecies { get; init; } = string.Empty;
    public string? PetColor { get; init; }
    public int PetOwnerId { get; init; }
    public string OwnerName { get; init; } = string.Empty;
    public int VetId { get; init; }
    public string VetName { get; init; } = string.Empty;

    /// <summary>Where it takes place: the clinic's address.</summary>
    public string? Location { get; init; }

    /// <summary>The vet's consultation fee.</summary>
    public decimal Fee { get; init; }

    public DateTime CreatedDate { get; init; }
    public DateTime? CompletedDate { get; init; }

    /// <summary>The wallet payment taken at booking; null for bookings made before payments existed.</summary>
    public PaymentInfoDto? Payment { get; init; }

    /// <summary>The owner's review, once the appointment is completed and reviewed. Only on the detail.</summary>
    public ReviewDto? Review { get; init; }
}

/// <summary>A lab appointment as listed.</summary>
public record LabAppointmentSummaryDto
{
    public int LabAppointmentId { get; init; }
    public DateTime AppointmentDateTime { get; init; }
    public string Status { get; init; } = string.Empty;
    public string? Notes { get; init; }

    public int PetId { get; init; }
    public string PetName { get; init; } = string.Empty;
    public string PetSpecies { get; init; } = string.Empty;
    public string? PetColor { get; init; }
    public int PetOwnerId { get; init; }
    public string OwnerName { get; init; } = string.Empty;
    public int LabId { get; init; }
    public string LabName { get; init; } = string.Empty;

    /// <summary>Where it takes place: the lab's address.</summary>
    public string? Location { get; init; }

    public IReadOnlyList<LabAppointmentTestDto> Tests { get; init; } = [];
    public decimal TotalFee { get; init; }
}

/// <summary>A lab appointment with what was paid and the owner's review.</summary>
public record LabAppointmentDto : LabAppointmentSummaryDto
{
    public DateTime CreatedDate { get; init; }
    public DateTime? CompletedDate { get; init; }

    /// <summary>The wallet payment taken at booking; null for bookings made before payments existed.</summary>
    public PaymentInfoDto? Payment { get; init; }

    public ReviewDto? Review { get; init; }
}

public record LabAppointmentTestDto
{
    public int LabAppointmentTestId { get; init; }
    public int LabTestId { get; init; }
    public string TestName { get; init; } = string.Empty;

    /// <summary>The fee when booked, after the lab's discount.</summary>
    public decimal Fee { get; init; }

    public string? TestResult { get; init; }
    public DateTime? ResultDate { get; init; }

    /// <summary>The lab's report file, downloaded from .../tests/{id}/result-file.</summary>
    public StoredFileDto? ResultFile { get; init; }
}

/// <summary>One bookable slot of a vet's day.</summary>
public record TimeSlotDto
{
    public DateTime StartTime { get; init; }
    public DateTime EndTime { get; init; }

    /// <summary>False when the slot is already booked or has passed.</summary>
    public bool IsAvailable { get; init; }
}

/// <summary>POST /appointments/vet</summary>
public record CreateVetAppointmentDto
{
    public int PetId { get; init; }
    public int PetOwnerId { get; init; }
    public int VetId { get; init; }
    public AppointmentType AppointmentType { get; init; } = AppointmentType.Clinic;

    /// <summary>An ISO-8601 instant with an offset (e.g. "2026-01-05T05:00:00Z"); must start one of the vet's slots.</summary>
    public DateTimeOffset AppointmentDateTime { get; init; }

    public string? Reason { get; init; }
    public string? Notes { get; init; }

    /// <summary>
    /// What the owner was shown and agreed to pay. If it costs something else by now, nothing is booked or paid (409).
    /// Without it, today's price applies.
    /// </summary>
    public decimal? ExpectedTotal { get; init; }
}

/// <summary>POST /appointments/lab</summary>
public record CreateLabAppointmentDto
{
    public int PetId { get; init; }
    public int PetOwnerId { get; init; }
    public int LabId { get; init; }

    /// <summary>An ISO-8601 instant with an offset.</summary>
    public DateTimeOffset AppointmentDateTime { get; init; }

    public string? Notes { get; init; }
    public List<int> TestIds { get; init; } = [];

    /// <summary>
    /// What the owner was shown and agreed to pay. If it costs something else by now, nothing is booked or paid (409).
    /// Without it, today's price applies.
    /// </summary>
    public decimal? ExpectedTotal { get; init; }
}

/// <summary>
/// PATCH /appointments/{vet|lab}/{id}/status. <see cref="Notes"/> (e.g. why it was rejected) is added to the
/// appointment's notes.
/// </summary>
public record UpdateAppointmentStatusDto
{
    public AppointmentStatus Status { get; init; }
    public string? Notes { get; init; }
}

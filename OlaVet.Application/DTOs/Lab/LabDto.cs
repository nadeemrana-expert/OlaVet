// =============================================
// File: OlaVet.Application/DTOs/Lab/LabDto.cs
// =============================================

namespace OlaVet.Application.DTOs.Lab;

public record LabDto
{
    public int LabId { get; init; }
    public string LabName { get; init; } = string.Empty;
    public string? LabAddress { get; init; }
    public string ContactNumber { get; init; } = string.Empty;
    public string? Specialization { get; init; }

    /// <summary>Discount on test fees, in percent.</summary>
    public decimal Discount { get; init; }

    /// <summary>Typical wait for results, in hours.</summary>
    public int? WaitTime { get; init; }

    /// <summary>Years in business.</summary>
    public int? Experience { get; init; }

    /// <summary>False: closed. It takes no new visits.</summary>
    public bool IsActive { get; init; }
    public double AverageRating { get; init; }
    public int ReviewCount { get; init; }

    /// <summary>
    /// One lab, for admins only: visits from today on, pending or confirmed. Closing the lab keeps them, already paid
    /// for, until someone cancels (and so refunds) them.
    /// </summary>
    public int? UpcomingVisits { get; init; }
}

/// <summary>PATCH /labs/{id}: false closes it, true reopens it.</summary>
public record SetLabActiveDto(bool IsActive);

/// <summary>
/// GET /labs/{id}/appointments. Appointments are limited to what the caller may see: everything for admins and
/// the lab's own technicians, only their own for a pet owner, nothing for anyone else.
/// </summary>
public record LabDetailsDto : LabDto
{
    public int TotalAppointments { get; init; }
    public IReadOnlyList<LabAppointmentListItemDto> Appointments { get; init; } = [];
}

public record LabAppointmentListItemDto
{
    public int LabAppointmentId { get; init; }
    public DateTime AppointmentDateTime { get; init; }
    public string Status { get; init; } = string.Empty;
    public string? PetName { get; init; }
    public string? OwnerName { get; init; }
}

/// <summary>A test from the catalogue. <see cref="Price"/> is what the given lab charges (its discount applied).</summary>
public record LabTestDto
{
    public int LabTestId { get; init; }
    public string LabTestName { get; init; } = string.Empty;
    public string? LabTestType { get; init; }
    public string? LabTestDescription { get; init; }
    public decimal ListPrice { get; init; }
    public decimal Price { get; init; }
    public int? TurnaroundTimeHours { get; init; }
}

/// <summary>PUT /appointments/lab/{id}/tests/{testId}/result</summary>
public record RecordLabResultDto
{
    public string TestResult { get; init; } = string.Empty;
}

/// <summary>GET /labs/{id}/test-settings: one catalogue test, and what the lab decided about it.</summary>
public record LabTestSettingDto
{
    public int LabTestId { get; init; }
    public string LabTestName { get; init; } = string.Empty;
    public string? LabTestType { get; init; }
    public bool IsOffered { get; init; }
    public decimal ListPrice { get; init; }

    /// <summary>The lab's own fee before its discount; null when it uses the list price.</summary>
    public decimal? Fee { get; init; }

    /// <summary>What an owner pays: the fee or list price, less the lab's discount.</summary>
    public decimal Price { get; init; }
}

/// <summary>POST /labs and PUT /labs/{id}: what an admin says about a lab.</summary>
public record SaveLabDto
{
    public string LabName { get; init; } = string.Empty;
    public string Specialization { get; init; } = string.Empty;
    public string LabAddress { get; init; } = string.Empty;
    public string ContactNumber { get; init; } = string.Empty;

    /// <summary>Discount on test fees, in percent.</summary>
    public decimal Discount { get; init; }
}

/// <summary>PUT /labs/{id}/test-settings/{testId}</summary>
public record UpdateLabTestSettingDto
{
    public bool IsOffered { get; init; } = true;
    public decimal? Fee { get; init; }
}

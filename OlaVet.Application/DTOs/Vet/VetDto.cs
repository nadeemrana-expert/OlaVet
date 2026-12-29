// =============================================
// File: OlaVet.Application/DTOs/Vet/VetDto.cs
// Request and response shapes for vets (the JSON contract the frontend uses).
// =============================================

using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.DTOs.Vet;

/// <summary>A vet with their rating, as returned by every list and lookup.</summary>
public record VetDto
{
    public int VetId { get; init; }
    public string VetName { get; init; } = string.Empty;
    public string? Specialization { get; init; }
    public string? ClinicLocation { get; init; }
    public decimal Fee { get; init; }
    public string ContactNumber { get; init; } = string.Empty;
    public string? Email { get; init; }
    public int? YearsOfExperience { get; init; }
    public string? LicenseNumber { get; init; }
    public bool IsActive { get; init; }

    /// <summary>False once the vet's account is deactivated: their profile and history stay, new visits can't be booked.</summary>
    public bool TakesBookings { get; init; }

    /// <summary>0 when the vet has no reviews yet.</summary>
    public double AverageRating { get; init; }
    public int ReviewCount { get; init; }

    /// <summary>The start of the first free slot (UTC); null when the next two weeks are full or no hours are set.</summary>
    public DateTime? NextAvailableAt { get; init; }
}

/// <summary>GET /vets. Everything is optional.</summary>
public record VetListQuery
{
    public int Page { get; init; } = 1;

    /// <summary>1 to 100.</summary>
    public int PageSize { get; init; } = 10;

    /// <summary>Part of the name, the specialization or the clinic's address, in any case.</summary>
    public string? Search { get; init; }

    /// <summary>One of GET /vets/specializations.</summary>
    public string? Specialization { get; init; }

    public VetSort Sort { get; init; }
}

/// <summary>GET /vets/{id}/details</summary>
public record VetDetailsDto : VetDto
{
    public IReadOnlyList<QualificationDto> Qualifications { get; init; } = [];
    public IReadOnlyList<VetServiceDto> Services { get; init; } = [];

    /// <summary>The weekly schedule (only slots marked available).</summary>
    public IReadOnlyList<AvailabilityDto> Availability { get; init; } = [];
}

public record QualificationDto
{
    public string QualificationName { get; init; } = string.Empty;
    public string? Institute { get; init; }
    public int? YearOfDegree { get; init; }
}

public record VetServiceDto
{
    public string ServiceType { get; init; } = string.Empty;
    public string? ServiceDescription { get; init; }
    public decimal? ServiceFee { get; init; }
}

public record AvailabilityDto
{
    /// <summary>Day name, e.g. "Monday".</summary>
    public string DayOfWeek { get; init; } = string.Empty;

    /// <summary>"HH:mm", clinic local time.</summary>
    public string StartTime { get; init; } = string.Empty;
    public string EndTime { get; init; } = string.Empty;
    public int SlotDurationMinutes { get; init; }
}

/// <summary>POST /vets (admin)</summary>
public record CreateVetDto
{
    public string VetName { get; init; } = string.Empty;
    public string? Specialization { get; init; }
    public string? ClinicLocation { get; init; }
    public decimal Fee { get; init; }
    public string ContactNumber { get; init; } = string.Empty;
    public string? Email { get; init; }
    public int? YearsOfExperience { get; init; }
    public string? LicenseNumber { get; init; }
}

/// <summary>PUT /vets/{id}: replaces the vet's profile (send every field).</summary>
public record UpdateVetDto
{
    public string VetName { get; init; } = string.Empty;
    public string? Specialization { get; init; }
    public string? ClinicLocation { get; init; }
    public decimal Fee { get; init; }
    public string ContactNumber { get; init; } = string.Empty;
    public string? Email { get; init; }
    public int? YearsOfExperience { get; init; }
    public string? LicenseNumber { get; init; }
}

/// <summary>
/// PUT /vets/{id}/availability: the vet's whole weekly schedule, replacing the current one. Times are the
/// clinic's local wall-clock times.
/// </summary>
public record ReplaceAvailabilityDto
{
    public List<AvailabilityWindowDto> Windows { get; init; } = [];
}

public record AvailabilityWindowDto
{
    public DayOfWeek DayOfWeek { get; init; }

    /// <summary>"09:00"</summary>
    public TimeOnly StartTime { get; init; }
    public TimeOnly EndTime { get; init; }
    public int SlotDurationMinutes { get; init; } = 30;
}

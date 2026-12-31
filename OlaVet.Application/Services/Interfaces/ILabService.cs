using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Lab;
using OlaVet.Application.DTOs.Review;
using OlaVet.Domain.Common;

namespace OlaVet.Application.Services.Interfaces;

public interface ILabService
{
    Task<Result<PagedResult<LabDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default);
    Task<Result<IReadOnlyList<LabDto>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<LabDto>> GetByIdAsync(int id, CancellationToken ct = default);

    /// <summary>A new lab offers the whole catalogue at list prices until someone says otherwise.</summary>
    Task<Result<LabDto>> CreateAsync(SaveLabDto dto, CancellationToken ct = default);

    /// <summary>Admins only. Visits already booked keep the fee they had.</summary>
    Task<Result<LabDto>> UpdateAsync(int id, SaveLabDto dto, CancellationToken ct = default);

    /// <summary>
    /// Closes or reopens it (admins only). A closed lab takes no new visits and only admins find it in lists; its page,
    /// its staff's work and the visits already paid for stay.
    /// </summary>
    Task<Result<LabDto>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default);

    /// <summary>The lab with its recent appointments, limited to those the caller may see.</summary>
    Task<Result<LabDetailsDto>> GetDetailsAsync(int id, CancellationToken ct = default);

    Task<Result<IReadOnlyList<LabDto>>> GetTopRatedAsync(int count, CancellationToken ct = default);
    Task<Result<IReadOnlyList<LabDto>>> SearchAsync(string term, CancellationToken ct = default);
    Task<Result<IReadOnlyList<LabDto>>> GetBySpecializationAsync(string specialization, CancellationToken ct = default);
    Task<Result<IReadOnlyList<ReviewDto>>> GetReviewsAsync(int id, CancellationToken ct = default);
    Task<Result<RatingDistributionDto>> GetRatingDistributionAsync(int id, CancellationToken ct = default);

    /// <summary>
    /// The active tests that can be booked, by name. With <paramref name="labId"/>, only those the lab offers, and
    /// <c>Price</c> is what it charges (its own fee, if set, less its discount); without it, the list price.
    /// </summary>
    Task<Result<IReadOnlyList<LabTestDto>>> GetTestsAsync(int? labId, CancellationToken ct = default);

    /// <summary>The whole catalogue with what this lab offers and charges (its technicians or an admin).</summary>
    Task<Result<IReadOnlyList<LabTestSettingDto>>> GetTestSettingsAsync(int id, CancellationToken ct = default);

    /// <summary>Whether the lab offers a test, and at what fee (its technicians or an admin). Bookings keep their fee.</summary>
    Task<Result<LabTestSettingDto>> UpdateTestSettingAsync(int id, int testId, UpdateLabTestSettingDto dto, CancellationToken ct = default);
}

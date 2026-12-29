using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.DTOs.Vet;
using OlaVet.Domain.Common;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>Vet profiles. Anyone signed in can browse; a vet may only edit their own profile.</summary>
public interface IVetService
{
    Task<Result<PagedResult<VetDto>>> GetPagedAsync(VetListQuery query, CancellationToken ct = default);

    /// <summary>What the listed vets specialize in, each once: the choices for a filter.</summary>
    Task<Result<IReadOnlyList<string>>> GetSpecializationsAsync(CancellationToken ct = default);
    Task<Result<IReadOnlyList<VetDto>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<VetDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<VetDetailsDto>> GetDetailsAsync(int id, CancellationToken ct = default);
    Task<Result<IReadOnlyList<VetDto>>> GetTopRatedAsync(int count, CancellationToken ct = default);
    Task<Result<IReadOnlyList<VetDto>>> SearchAsync(string term, CancellationToken ct = default);
    Task<Result<IReadOnlyList<VetDto>>> GetBySpecializationAsync(string specialization, CancellationToken ct = default);

    /// <summary>Vets whose weekly schedule covers the given moment (interpreted in the clinic's time zone).</summary>
    Task<Result<IReadOnlyList<VetDto>>> GetAvailableAsync(DateTimeOffset at, CancellationToken ct = default);

    Task<Result<IReadOnlyList<ReviewDto>>> GetReviewsAsync(int id, CancellationToken ct = default);
    Task<Result<RatingDistributionDto>> GetRatingDistributionAsync(int id, CancellationToken ct = default);
    Task<Result<VetDto>> CreateAsync(CreateVetDto dto, CancellationToken ct = default);
    Task<Result<VetDto>> UpdateAsync(int id, UpdateVetDto dto, CancellationToken ct = default);

    /// <summary>
    /// Replaces the vet's weekly schedule (the vet themselves or an admin). Existing bookings are kept even if
    /// they now fall outside the hours; new bookings must fit the new slots.
    /// </summary>
    Task<Result<IReadOnlyList<AvailabilityDto>>> ReplaceAvailabilityAsync(int id, ReplaceAvailabilityDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);
}

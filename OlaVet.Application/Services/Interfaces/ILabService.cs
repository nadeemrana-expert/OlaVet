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

    /// <summary>The lab with its recent appointments, limited to those the caller may see.</summary>
    Task<Result<LabDetailsDto>> GetDetailsAsync(int id, CancellationToken ct = default);

    Task<Result<IReadOnlyList<LabDto>>> GetTopRatedAsync(int count, CancellationToken ct = default);
    Task<Result<IReadOnlyList<LabDto>>> SearchAsync(string term, CancellationToken ct = default);
    Task<Result<IReadOnlyList<LabDto>>> GetBySpecializationAsync(string specialization, CancellationToken ct = default);
    Task<Result<IReadOnlyList<ReviewDto>>> GetReviewsAsync(int id, CancellationToken ct = default);
    Task<Result<RatingDistributionDto>> GetRatingDistributionAsync(int id, CancellationToken ct = default);
}

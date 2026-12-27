using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Review;
using OlaVet.Domain.Enums;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>
/// Writing reviews. A pet owner reviews each of their completed vet or lab appointments, or delivered orders,
/// once (the id is the appointment's or the order's); they can edit or delete it later, and
/// an admin can delete it. Reading reviews is on the vet, lab and store endpoints.
/// </summary>
public interface IReviewService
{
    Task<Result<ReviewDto>> CreateAsync(ReviewTarget target, int id, SaveReviewDto dto, CancellationToken ct = default);
    Task<Result<ReviewDto>> UpdateAsync(ReviewTarget target, int id, SaveReviewDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(ReviewTarget target, int id, CancellationToken ct = default);
}

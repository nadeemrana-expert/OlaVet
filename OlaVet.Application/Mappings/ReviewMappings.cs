// =============================================
// File: OlaVet.Application/Mappings/ReviewMappings.cs
// =============================================

using OlaVet.Application.DTOs.Review;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Mappings;

public static class ReviewMappings
{
    public static ReviewDto ToDto(this VetReview r) => Review(r.VetReviewId, r.Rating, r.Comments, r.ReviewDateTime, r.PetOwner);
    public static ReviewDto ToDto(this LabReview r) => Review(r.LabReviewId, r.Rating, r.Comments, r.ReviewDateTime, r.PetOwner);
    public static ReviewDto ToDto(this StoreReview r) => Review(r.StoreReviewId, r.Rating, r.Comments, r.ReviewDateTime, r.PetOwner);

    public static RatingDistributionDto ToDto(this RatingDistribution d)
    {
        var total = d.Total;
        var sum = d.OneStar + 2 * d.TwoStar + 3 * d.ThreeStar + 4 * d.FourStar + 5 * d.FiveStar;
        return new RatingDistributionDto
        {
            OneStar = d.OneStar,
            TwoStars = d.TwoStar,
            ThreeStars = d.ThreeStar,
            FourStars = d.FourStar,
            FiveStars = d.FiveStar,
            TotalReviews = total,
            AverageRating = total == 0 ? 0 : Math.Round((double)sum / total, 2),
        };
    }

    private static ReviewDto Review(int id, int rating, string? comments, DateTime at, PetOwner? owner) => new()
    {
        ReviewId = id,
        Rating = rating,
        Comments = comments,
        ReviewDateTime = at,
        OwnerName = owner?.OwnerName ?? "Anonymous",
    };
}

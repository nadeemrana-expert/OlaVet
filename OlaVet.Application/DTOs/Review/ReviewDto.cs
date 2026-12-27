// =============================================
// File: OlaVet.Application/DTOs/Review/ReviewDto.cs
// Review shapes shared by vets, labs and stores.
// =============================================

namespace OlaVet.Application.DTOs.Review;

/// <summary>One review, as listed under a vet, lab or store.</summary>
public record ReviewDto
{
    public int ReviewId { get; init; }
    public int Rating { get; init; }
    public string? Comments { get; init; }
    public DateTime ReviewDateTime { get; init; }
    public string OwnerName { get; init; } = string.Empty;
}

/// <summary>How many reviews gave each star rating.</summary>
public record RatingDistributionDto
{
    public int FiveStars { get; init; }
    public int FourStars { get; init; }
    public int ThreeStars { get; init; }
    public int TwoStars { get; init; }
    public int OneStar { get; init; }
    public int TotalReviews { get; init; }
    public double AverageRating { get; init; }
}

/// <summary>
/// POST or PUT on /appointments/vet/{id}/review, /appointments/lab/{id}/review or /orders/{id}/review: the pet
/// owner's rating (1-5) of a completed appointment or a delivered order.
/// </summary>
public record SaveReviewDto
{
    public int Rating { get; init; }
    public string? Comments { get; init; }
}

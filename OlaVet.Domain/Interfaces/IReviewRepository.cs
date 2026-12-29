// =============================================
// File: OlaVet.Domain/Interfaces/IReviewRepository.cs
// Combined review repository interface
// =============================================

using System.Linq.Expressions;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;

namespace OlaVet.Domain.Interfaces;

/// <summary>
/// Review repository handling all review types
/// </summary>
public interface IReviewRepository
{
    // =============================================
    // VET REVIEWS
    // =============================================
    
    /// <summary>
    /// Get all reviews for a vet
    /// </summary>
    Task<IEnumerable<VetReview>> GetVetReviewsAsync(int vetId);
    
    /// <summary>
    /// Get vet reviews by pet owner
    /// </summary>
    Task<IEnumerable<VetReview>> GetVetReviewsByOwnerAsync(int ownerId);
    
    /// <summary>
    /// Get vet review by appointment
    /// </summary>
    Task<VetReview?> GetVetReviewByAppointmentAsync(int appointmentId);
    
    // =============================================
    // LAB REVIEWS
    // =============================================
    
    /// <summary>
    /// Get all reviews for a lab
    /// </summary>
    Task<IEnumerable<LabReview>> GetLabReviewsAsync(int labId);
    
    /// <summary>
    /// Get lab reviews by pet owner
    /// </summary>
    Task<IEnumerable<LabReview>> GetLabReviewsByOwnerAsync(int ownerId);
    
    /// <summary>
    /// Get lab review by appointment
    /// </summary>
    Task<LabReview?> GetLabReviewByAppointmentAsync(int appointmentId);
    
    // =============================================
    // STORE REVIEWS
    // =============================================
    
    /// <summary>
    /// Get all reviews for a store
    /// </summary>
    Task<IEnumerable<StoreReview>> GetStoreReviewsAsync(int storeId);
    
    /// <summary>
    /// Get store reviews by pet owner
    /// </summary>
    Task<IEnumerable<StoreReview>> GetStoreReviewsByOwnerAsync(int ownerId);
    
    /// <summary>
    /// Get store review by order
    /// </summary>
    Task<StoreReview?> GetStoreReviewByOrderAsync(int orderId);
    
    // =============================================
    // AGGREGATE METHODS
    // =============================================
    
    /// <summary>
    /// Get average rating for any entity type
    /// </summary>
    Task<double> GetAverageRatingAsync(string entityType, int entityId);
    
    /// <summary>
    /// Get review count for any entity type
    /// </summary>
    Task<int> GetReviewCountAsync(string entityType, int entityId);
    
    /// <summary>
    /// Get rating distribution (1-5 stars breakdown)
    /// </summary>
    Task<RatingDistribution> GetRatingDistributionAsync(ReviewTarget target, int entityId);

    /// <summary>Average rating and review count for each id that has reviews, in one grouped query.</summary>
    Task<IReadOnlyDictionary<int, RatingSummary>> GetRatingSummariesAsync(ReviewTarget target, IReadOnlyCollection<int> entityIds);
    
    /// <summary>The most recent reviews in <paramref name="scope"/>, newest first, across vets, labs and stores.</summary>
    Task<IEnumerable<RecentReview>> GetRecentReviewsAsync(int count, ReviewScope scope);
}

/// <summary>
/// Which reviews someone's "recent reviews" shows: an admin all of them; a vet, lab or store the reviews about
/// itself; a pet owner the reviews they wrote. Anyone else sees none.
/// </summary>
public sealed record ReviewScope
{
    public static ReviewScope Everyone { get; } = new() { All = true };

    public bool All { get; init; }
    public int? VetId { get; init; }
    public int? LabId { get; init; }
    public int? StoreId { get; init; }

    /// <summary>Reviews written by this pet owner, of any vet, lab or store.</summary>
    public int? PetOwnerId { get; init; }

    public bool CoversVets => All || VetId is not null || PetOwnerId is not null;
    public bool CoversLabs => All || LabId is not null || PetOwnerId is not null;
    public bool CoversStores => All || StoreId is not null || PetOwnerId is not null;

    public Expression<Func<VetReview, bool>> VetReviews =>
        All ? _ => true : r => r.VetId == VetId || r.PetOwnerId == PetOwnerId;

    public Expression<Func<LabReview, bool>> LabReviews =>
        All ? _ => true : r => r.LabId == LabId || r.PetOwnerId == PetOwnerId;

    public Expression<Func<StoreReview, bool>> StoreReviews =>
        All ? _ => true : r => r.StoreId == StoreId || r.PetOwnerId == PetOwnerId;
}

/// <summary>
/// Rating breakdown by star count
/// </summary>
/// <summary>Average and count of an entity's ratings. Entities without reviews have no summary.</summary>
public sealed record RatingSummary(double AverageRating, int ReviewCount);

public class RatingDistribution
{
    public int OneStar { get; set; }
    public int TwoStar { get; set; }
    public int ThreeStar { get; set; }
    public int FourStar { get; set; }
    public int FiveStar { get; set; }
    public int Total => OneStar + TwoStar + ThreeStar + FourStar + FiveStar;
}

/// <summary>
/// Recent review DTO for dashboard
/// </summary>
public class RecentReview
{
    public string ReviewType { get; set; } = string.Empty; // Vet, Lab, Store
    public int ReviewId { get; set; }
    public int EntityId { get; set; }
    public string EntityName { get; set; } = string.Empty;
    public int Rating { get; set; }
    public string? Comments { get; set; }
    public DateTime ReviewDateTime { get; set; }
    public string OwnerName { get; set; } = string.Empty;
}

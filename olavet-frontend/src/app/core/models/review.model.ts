// =============================================
// Review models — maps to OlaVet.Application.DTOs.Review
// =============================================

/** A review as listed under a vet, lab or store (mirrors ReviewDto). */
export interface Review {
  reviewId: number;
  rating: number;
  comments?: string;       // backend sends 'comments'
  reviewDateTime: string;  // backend sends 'reviewDateTime'
  ownerName: string;       // backend sends 'ownerName'
  // Dashboard recent-reviews also sends these:
  reviewType?: string;     // 'Vet' | 'Lab' | 'Store'
  entityId?: number;
  entityName?: string;
}

/**
 * POST or PUT on /appointments/vet/{id}/review, /appointments/lab/{id}/review or /orders/{id}/review:
 * the pet owner's rating of a completed appointment or a delivered order.
 */
export interface SaveReviewRequest {
  rating: number;
  comments?: string;
}

export interface RatingDistribution {
  fiveStars: number;
  fourStars: number;
  threeStars: number;
  twoStars: number;
  oneStar: number;
  totalReviews: number;
  averageRating: number;
}

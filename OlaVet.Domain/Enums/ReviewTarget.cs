namespace OlaVet.Domain.Enums;

/// <summary>What a review is about. Each target has its own review table (vet_reviews, lab_reviews, store_reviews).</summary>
public enum ReviewTarget
{
    Vet,
    Lab,
    Store,
}

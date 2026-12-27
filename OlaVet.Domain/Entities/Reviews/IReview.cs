namespace OlaVet.Domain.Entities;

/// <summary>What vet, lab and store reviews have in common: one owner's rating of one appointment or order.</summary>
public interface IReview
{
    int PetOwnerId { get; }
    int Rating { get; set; }
    string? Comments { get; set; }
    DateTime ReviewDateTime { get; set; }
}

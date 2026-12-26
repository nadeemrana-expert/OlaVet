// =============================================
// REVIEW ENTITY TEMPLATE
// Use this for: VetReview, LabReview, StoreReview
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class StoreReviewConfiguration : IEntityTypeConfiguration<StoreReview>
{
    public void Configure(EntityTypeBuilder<StoreReview> builder)
    {
        builder.HasKey(sr => sr.StoreReviewId);

        // Properties
        builder.Property(sr => sr.Rating)
            .IsRequired();

        builder.Property(sr => sr.Comments)
            .HasMaxLength(1000);

        // Check constraint: Rating must be 1-5
        builder.ToTable(t => t.HasCheckConstraint("ck_store_reviews_rating", "rating BETWEEN 1 AND 5"));

        // Indexes
        builder.HasIndex(sr => sr.StoreId);

        builder.HasIndex(sr => sr.Rating);

        builder.HasIndex(vr => vr.ReviewDateTime);

        builder.HasIndex(sr => sr.PetOwnerId);

        // Composite covering index for rating aggregation queries
        builder.HasIndex(sr => new { sr.StoreId, sr.Rating });
    }
}

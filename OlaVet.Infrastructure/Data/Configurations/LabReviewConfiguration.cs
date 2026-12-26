// =============================================
// REVIEW ENTITY TEMPLATE
// Use this for: VetReview, LabReview, StoreReview
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class LabReviewConfiguration : IEntityTypeConfiguration<LabReview>
{
    public void Configure(EntityTypeBuilder<LabReview> builder)
    {
        builder.HasKey(lr => lr.LabReviewId);

        // Properties
        builder.Property(lr => lr.Rating)
            .IsRequired();

        builder.Property(lr => lr.Comments)
            .HasMaxLength(1000);

        // Check constraint: Rating must be 1-5
        builder.ToTable(t => t.HasCheckConstraint("ck_lab_reviews_rating", "rating BETWEEN 1 AND 5"));

        // Indexes
        builder.HasIndex(lr => lr.LabId);

        builder.HasIndex(lr => lr.Rating);

        builder.HasIndex(lr => lr.ReviewDateTime);

        builder.HasIndex(lr => lr.PetOwnerId);

        // Composite covering index for rating aggregation queries
        builder.HasIndex(lr => new { lr.LabId, lr.Rating });
    }
}

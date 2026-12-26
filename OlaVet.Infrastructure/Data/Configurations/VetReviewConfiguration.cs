// =============================================
// REVIEW ENTITY TEMPLATE
// Use this for: VetReview, LabReview, StoreReview
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class VetReviewConfiguration : IEntityTypeConfiguration<VetReview>
{
    public void Configure(EntityTypeBuilder<VetReview> builder)
    {
        builder.HasKey(vr => vr.VetReviewId);

        // Properties
        builder.Property(vr => vr.Rating)
            .IsRequired();

        builder.Property(vr => vr.Comments)
            .HasMaxLength(1000);

        // Check constraint: Rating must be 1-5
        builder.ToTable(t => t.HasCheckConstraint("ck_vet_reviews_rating", "rating BETWEEN 1 AND 5"));

        // Indexes
        builder.HasIndex(vr => vr.VetId);

        builder.HasIndex(vr => vr.Rating);

        builder.HasIndex(vr => vr.ReviewDateTime);

        builder.HasIndex(vr => vr.PetOwnerId);

        // Composite covering index for rating aggregation queries
        builder.HasIndex(vr => new { vr.VetId, vr.Rating });
    }
}

// =============================================
// File: OlaVet.Infrastructure/Data/Configurations/PetOwnerConfiguration.cs
// Fluent API configuration for PetOwner entity
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

/// <summary>
/// Configuration for PetOwner entity
/// Implements IEntityTypeConfiguration to separate configuration from DbContext
/// </summary>
public class PetOwnerConfiguration : IEntityTypeConfiguration<PetOwner>
{
    public void Configure(EntityTypeBuilder<PetOwner> builder)
    {
        // =============================================
        // TABLE CONFIGURATION
        // =============================================

        // Specify table name (optional - defaults to DbSet property name)

        // =============================================
        // PRIMARY KEY
        // =============================================

        builder.HasKey(p => p.PetOwnerId);

        // =============================================
        // PROPERTY CONFIGURATION
        // =============================================

        // Required properties with max length
        builder.Property(p => p.OwnerName)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(p => p.Email)
            .IsRequired()
            // citext = case-insensitive text: "Ann@x.com" and "ann@x.com" are the same address,
            // both for the unique index and for lookups.
            .HasColumnType("citext");

        builder.Property(p => p.ContactNumber)
            .IsRequired()
            .HasMaxLength(20);

        // Optional properties
        builder.Property(p => p.HomeAddress)
            .HasMaxLength(300);

        builder.Property(p => p.Gender)
            .HasMaxLength(10);

        // Decimal configuration - IMPORTANT for money fields
        builder.Property(p => p.Wallet)
            .HasPrecision(18, 2)  // 18 digits total, 2 after decimal
            .HasDefaultValue(0m);

        builder.ToTable(t => t.HasCheckConstraint("ck_pet_owners_wallet", "wallet >= 0"));

        // Optimistic concurrency (xmin) protects the wallet balance from lost updates.
        builder.Property<uint>("Version").IsRowVersion();

        // =============================================
        // INDEXES FOR PERFORMANCE
        // =============================================

        // Unique index on Email (can't have duplicate emails)
        builder.HasIndex(p => p.Email)
            .IsUnique();

        // Look-ups by phone number. Not unique: a household may share one phone, owners may sign up without
        // one (stored as ""), and the account's identity is the email anyway.
        builder.HasIndex(p => p.ContactNumber);

        // Non-unique index on RegistrationDate for queries like "owners registered in last month"
        builder.HasIndex(p => p.RegistrationDate);

        // Composite index for common query patterns
        builder.HasIndex(p => new { p.IsActive, p.RegistrationDate });

        // =============================================
        // RELATIONSHIPS
        // =============================================
        // Note: Navigation properties are configured automatically by convention
        // We only need to configure them if we want non-default behavior

        // One-to-Many: PetOwner → Pets
        builder.HasMany(p => p.Pets)
            .WithOne(pet => pet.PetOwner)
            .HasForeignKey(pet => pet.PetOwnerId)
            .OnDelete(DeleteBehavior.Cascade);  // Delete pets when owner is deleted

        // LEARNING NOTE: Why configure relationships?
        // - Control cascade behavior (Cascade, Restrict, SetNull)
        // - Specify foreign key names
        // - Configure required vs optional relationships
    }
}

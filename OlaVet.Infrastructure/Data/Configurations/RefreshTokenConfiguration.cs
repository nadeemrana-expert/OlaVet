// =============================================
// File: OlaVet.Infrastructure/Data/Configurations/RefreshTokenConfiguration.cs
// Fluent API configuration for RefreshToken entity
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {

        builder.HasKey(rt => rt.RefreshTokenId);

        // SHA-256 as 64 hex characters; the token itself is never stored.
        builder.Property(rt => rt.TokenHash)
            .IsRequired()
            .HasMaxLength(64)
            .IsFixedLength();

        builder.Property(rt => rt.CreatedByIp)
            .HasMaxLength(50);

        builder.Property(rt => rt.RevokedByIp)
            .HasMaxLength(50);

        builder.Property(rt => rt.ReplacedByTokenHash)
            .HasMaxLength(64)
            .IsFixedLength();

        builder.Property(rt => rt.RevokeReason)
            .HasMaxLength(256);

        // Index for fast lookup by token
        builder.HasIndex(rt => rt.TokenHash)
            .IsUnique();

        // Ignore computed properties
        builder.Ignore(rt => rt.IsExpired);
        builder.Ignore(rt => rt.IsRevoked);
        builder.Ignore(rt => rt.IsActive);
    }
}

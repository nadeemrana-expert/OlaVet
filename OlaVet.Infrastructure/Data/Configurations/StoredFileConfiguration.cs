using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class StoredFileConfiguration : IEntityTypeConfiguration<StoredFile>
{
    public void Configure(EntityTypeBuilder<StoredFile> builder)
    {
        builder.HasKey(f => f.StoredFileId);

        // The application assigns time-ordered (version 7) ids, so the database never generates them.
        builder.Property(f => f.StoredFileId).ValueGeneratedNever();

        builder.Property(f => f.FileName).HasMaxLength(255).IsRequired();
        builder.Property(f => f.ContentType).HasMaxLength(100).IsRequired();
        builder.Property(f => f.Sha256).HasMaxLength(64).IsFixedLength().IsRequired();

        builder.ToTable(t => t.HasCheckConstraint("ck_stored_files_size", "size_bytes > 0"));

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(f => f.UploadedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(f => f.Content)
            .WithOne()
            .HasForeignKey<StoredFileContent>(c => c.StoredFileId)
            .IsRequired()
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class StoredFileContentConfiguration : IEntityTypeConfiguration<StoredFileContent>
{
    public void Configure(EntityTypeBuilder<StoredFileContent> builder)
    {
        builder.HasKey(c => c.StoredFileId);
        builder.Property(c => c.Data).IsRequired();
    }
}

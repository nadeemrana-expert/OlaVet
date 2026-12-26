using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class VetAvailabilityConfiguration : IEntityTypeConfiguration<VetAvailability>
{
    public void Configure(EntityTypeBuilder<VetAvailability> builder)
    {

        builder.HasKey(va => va.AvailabilityId);

        // PROPERTIES
        builder.Property(va => va.DayOfWeek)
            .IsRequired(); // stored as text ("Monday") by the enum convention in OlaVetDbContext

        builder.Property(va => va.StartTime)
            .IsRequired();

        builder.Property(va => va.EndTime)
            .IsRequired();

        // INDEXES
        builder.HasIndex(va => new { va.VetId, va.DayOfWeek, va.StartTime })
            .IsUnique();

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("ck_vet_availabilities_time_range", "end_time > start_time");
            t.HasCheckConstraint("ck_vet_availabilities_slot_duration", "slot_duration_minutes > 0");
        });

        // RELATIONSHIPS
        builder.HasOne(va => va.Vet)
            .WithMany(v => v.Availabilities)
            .HasForeignKey(va => va.VetId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

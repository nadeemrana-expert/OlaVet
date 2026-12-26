using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class LabTestConfiguration : IEntityTypeConfiguration<LabTest>
{
    public void Configure(EntityTypeBuilder<LabTest> builder)
    {

        builder.HasKey(lt => lt.LabTestId);

        // PROPERTIES
        builder.Property(lt => lt.LabTestName)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(lt => lt.LabTestType)
            .HasMaxLength(100);

        builder.Property(lt => lt.LabTestDescription)
            .HasMaxLength(500);

        builder.Property(lt => lt.TestFee)
            .HasPrecision(18, 2)
            .IsRequired();

        // INDEXES
        builder.HasIndex(lt => lt.LabTestName);

        builder.HasIndex(lt => lt.LabTestType);

        // RELATIONSHIPS
        // Many-to-Many join table relationship
        builder.HasMany(lt => lt.LabAppointmentTests)
            .WithOne(lat => lat.LabTest)
            .HasForeignKey(lat => lat.LabTestId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

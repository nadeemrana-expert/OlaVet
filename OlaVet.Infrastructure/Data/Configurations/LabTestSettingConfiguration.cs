using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class LabTestSettingConfiguration : IEntityTypeConfiguration<LabTestSetting>
{
    public void Configure(EntityTypeBuilder<LabTestSetting> builder)
    {
        builder.HasKey(s => new { s.LabId, s.LabTestId });

        builder.Property(s => s.Fee).HasPrecision(18, 2);
        builder.ToTable(t => t.HasCheckConstraint("ck_lab_test_settings_fee", "fee > 0"));

        // A setting means nothing without its lab and test.
        builder.HasOne(s => s.Lab).WithMany().HasForeignKey(s => s.LabId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(s => s.LabTest).WithMany().HasForeignKey(s => s.LabTestId).OnDelete(DeleteBehavior.Cascade);
    }
}

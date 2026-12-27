using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class LabAppointmentTestConfiguration : IEntityTypeConfiguration<LabAppointmentTest>
{
    public void Configure(EntityTypeBuilder<LabAppointmentTest> builder)
    {

        builder.HasKey(lat => lat.LabAppointmentTestId);

        // =============================================
        // PROPERTIES
        // =============================================
        builder.Property(lat => lat.TestResult)
            .HasMaxLength(2000); // Results can be long text

        // =============================================
        // INDEXES
        // =============================================
        // Crucial for retrieving all tests for a single appointment
        // The same test can't be booked twice in one appointment.
        builder.HasIndex(lat => new { lat.LabAppointmentId, lat.LabTestId })
            .IsUnique();

        builder.Property(lat => lat.Fee)
            .HasPrecision(18, 2);

        builder.ToTable(t => t.HasCheckConstraint("ck_lab_appointment_tests_fee", "fee >= 0"));

        // =============================================
        // RELATIONSHIPS
        // =============================================
        builder.HasOne(lat => lat.LabAppointment)
            .WithMany(la => la.LabAppointmentTests)
            .HasForeignKey(lat => lat.LabAppointmentId)
            .OnDelete(DeleteBehavior.Cascade); // If appointment is deleted, delete its tests

        builder.HasOne(lat => lat.LabTest)
            .WithMany(lt => lt.LabAppointmentTests)
            .HasForeignKey(lat => lat.LabTestId)
            .OnDelete(DeleteBehavior.Restrict); // Don't delete test results if catalog item is deleted

        builder.HasOne(lat => lat.ResultFile)
            .WithOne()
            .HasForeignKey<LabAppointmentTest>(lat => lat.ResultFileId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

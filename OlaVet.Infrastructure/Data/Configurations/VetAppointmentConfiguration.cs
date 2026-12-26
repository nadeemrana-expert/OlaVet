// =============================================
// File: OlaVet.Infrastructure/Data/Configurations/VetAppointmentConfiguration.cs
// Configuration for VetAppointment - Most important transactional entity
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class VetAppointmentConfiguration : IEntityTypeConfiguration<VetAppointment>
{
    public void Configure(EntityTypeBuilder<VetAppointment> builder)
    {

        builder.HasKey(va => va.VetAppointmentId);

        // =============================================
        // PROPERTIES
        // =============================================

        builder.Property(va => va.Reason)
            .HasMaxLength(500);

        builder.Property(va => va.Notes)
            .HasMaxLength(1000);

        builder.Property(va => va.AppointmentDateTime)
            .IsRequired();

        // Optimistic concurrency: PostgreSQL's xmin system column changes on every row update, so two
        // requests that both try to confirm/cancel the same appointment can't silently overwrite each other.
        builder.Property<uint>("Version").IsRowVersion();

        // A vet can't have two active bookings at the same instant. Partial unique index: cancelled,
        // rejected and finished appointments don't block the slot.
        builder.HasIndex(va => new { va.VetId, va.AppointmentDateTime })
            .IsUnique()
            .HasFilter("status IN ('Pending', 'Confirmed')");

        // =============================================
        // CRITICAL INDEXES FOR PERFORMANCE
        // =============================================
        // These indexes are crucial for a production system with 500K+ appointments

        // 1. Index on AppointmentDateTime - Most common query: "appointments today/this week"
        builder.HasIndex(va => va.AppointmentDateTime);

        // 2. Index on Status - Filter by status (Pending, Confirmed, ...)
        builder.HasIndex(va => va.Status);

        // 3. Index on VetId - "Show all appointments for this vet"
        builder.HasIndex(va => va.VetId);

        // 4. Index on PetOwnerId - "Show my appointments"
        builder.HasIndex(va => va.PetOwnerId);

        // 5. COMPOSITE INDEX - Most powerful for common queries
        // "Show scheduled appointments for vet X on date Y"
        builder.HasIndex(va => new { va.VetId, va.AppointmentDateTime, va.Status });

        // 6. Covering index for appointment listings
        // Includes frequently queried columns to avoid table lookups
        builder.HasIndex(va => new { va.Status, va.AppointmentDateTime })
            .IncludeProperties(va => new { va.VetId, va.PetId, va.Reason });

        // =============================================
        // RELATIONSHIPS
        // =============================================

        // Many-to-One: VetAppointment → Pet
        builder.HasOne(va => va.Pet)
            .WithMany(p => p.VetAppointments)
            .HasForeignKey(va => va.PetId)
            .OnDelete(DeleteBehavior.Restrict);  // Don't delete appointments if pet deleted

        // Many-to-One: VetAppointment → PetOwner
        builder.HasOne(va => va.PetOwner)
            .WithMany(po => po.VetAppointments)
            .HasForeignKey(va => va.PetOwnerId)
            .OnDelete(DeleteBehavior.Restrict);

        // Many-to-One: VetAppointment → Vet
        builder.HasOne(va => va.Vet)
            .WithMany(v => v.VetAppointments)
            .HasForeignKey(va => va.VetId)
            .OnDelete(DeleteBehavior.Restrict);

        // One-to-One: VetAppointment ↔ VetPayment (Optional)
        builder.HasOne(va => va.VetPayment)
            .WithOne(vp => vp.VetAppointment)
            .HasForeignKey<VetPayment>(vp => vp.VetAppointmentId)
            .OnDelete(DeleteBehavior.Cascade);

        // One-to-One: VetAppointment ↔ VetReview (Optional)
        builder.HasOne(va => va.VetReview)
            .WithOne(vr => vr.VetAppointment)
            .HasForeignKey<VetReview>(vr => vr.VetAppointmentId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

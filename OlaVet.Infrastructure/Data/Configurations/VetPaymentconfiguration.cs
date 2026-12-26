// =============================================
// PAYMENT ENTITY TEMPLATE
// Use this for: VetPayment, LabPayment, StorePayment
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class VetPaymentConfiguration : IEntityTypeConfiguration<VetPayment>
{
    public void Configure(EntityTypeBuilder<VetPayment> builder)
    {
        builder.HasKey(vp => vp.VetPaymentId);

        // Properties
        builder.Property(vp => vp.Amount)
            .HasPrecision(18, 2)
            .IsRequired();

        builder.Property(vp => vp.PaymentMethod)
            .HasMaxLength(20); // enum stored as text

        builder.ToTable(t => t.HasCheckConstraint("ck_vet_payments_amount", "amount >= 0"));

        builder.Property(vp => vp.TransactionId)
            .HasMaxLength(100);

        // Unique index on TransactionId
        builder.HasIndex(vp => vp.TransactionId)
            .IsUnique();

        // Index on payment date
        builder.HasIndex(vp => vp.PaymentDateTime);

        // FK indexes for query performance
        builder.HasIndex(vp => vp.VetId);

        builder.HasIndex(vp => vp.PetOwnerId);

        // Relationships configured in VetAppointment
    }
}

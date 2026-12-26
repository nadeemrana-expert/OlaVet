// =============================================
// PAYMENT ENTITY TEMPLATE
// Use this for: VetPayment, LabPayment, StorePayment
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class LabPaymentConfiguration : IEntityTypeConfiguration<LabPayment>
{
    public void Configure(EntityTypeBuilder<LabPayment> builder)
    {
        builder.HasKey(lp => lp.LabPaymentId);

        // Properties
        builder.Property(lp => lp.Amount)
            .HasPrecision(18, 2)
            .IsRequired();

        builder.Property(lp => lp.PaymentMethod)
            .HasMaxLength(20); // enum stored as text

        builder.ToTable(t => t.HasCheckConstraint("ck_lab_payments_amount", "amount >= 0"));

        builder.Property(lp => lp.TransactionId)
            .HasMaxLength(100);

        // Unique index on TransactionId
        builder.HasIndex(lp => lp.TransactionId)
            .IsUnique();

        // Index on payment date
        builder.HasIndex(lp => lp.PaymentDateTime);

        // FK indexes for query performance
        builder.HasIndex(lp => lp.LabId);

        builder.HasIndex(lp => lp.PetOwnerId);

        // Relationships configured in LabAppointment
    }
}

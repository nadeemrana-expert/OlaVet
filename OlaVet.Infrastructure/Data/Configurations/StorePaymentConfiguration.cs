// =============================================
// PAYMENT ENTITY TEMPLATE
// Use this for: VetPayment, LabPayment, StorePayment
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class StorePaymentConfiguration : IEntityTypeConfiguration<StorePayment>
{
    public void Configure(EntityTypeBuilder<StorePayment> builder)
    {
        builder.HasKey(sp => sp.StorePaymentId);

        // Properties
        builder.Property(sp => sp.Amount)
            .HasPrecision(18, 2)
            .IsRequired();

        builder.Property(sp => sp.PaymentMethod)
            .HasMaxLength(20); // enum stored as text

        builder.ToTable(t => t.HasCheckConstraint("ck_store_payments_amount", "amount >= 0"));

        builder.Property(sp => sp.TransactionId)
            .HasMaxLength(100);

        // Unique index on TransactionId
        builder.HasIndex(sp => sp.TransactionId)
            .IsUnique();

        // Index on payment date
        builder.HasIndex(sp => sp.PaymentDateTime);

        // FK indexes for query performance
        builder.HasIndex(sp => sp.StoreId);

        builder.HasIndex(sp => sp.PetOwnerId);

        // Relationships configured in StoreAppointment
    }
}

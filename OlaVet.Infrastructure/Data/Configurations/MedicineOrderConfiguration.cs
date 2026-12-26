// =============================================
// File: OlaVet.Infrastructure/Data/Configurations/MedicineOrderConfiguration.cs
// Configuration for MedicineOrder (Order Header)
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class MedicineOrderConfiguration : IEntityTypeConfiguration<MedicineOrder>
{
    public void Configure(EntityTypeBuilder<MedicineOrder> builder)
    {

        builder.HasKey(mo => mo.MedicineOrderId);

        // =============================================
        // PROPERTIES
        // =============================================

        builder.Property(mo => mo.TotalAmount)
            .HasPrecision(18, 2)
            .IsRequired();

        builder.ToTable(t => t.HasCheckConstraint("ck_medicine_orders_total_amount", "total_amount >= 0"));
        builder.Property<uint>("Version").IsRowVersion(); // optimistic concurrency (xmin)

        builder.Property(mo => mo.DeliveryAddress)
            .HasMaxLength(300);

        builder.Property(mo => mo.OrderDateTime)
            .IsRequired();  // Database-level default

        // =============================================
        // INDEXES
        // =============================================

        // Index on PetOwnerId - "My orders"
        builder.HasIndex(mo => mo.PetOwnerId);

        // Index on OrderDateTime - "Recent orders"
        builder.HasIndex(mo => mo.OrderDateTime);

        // Index on Status - "Pending orders", "Delivered orders"
        builder.HasIndex(mo => mo.Status);

        // Composite index for store's orders by status
        builder.HasIndex(mo => new { mo.StoreId, mo.Status, mo.OrderDateTime });

        // =============================================
        // RELATIONSHIPS
        // =============================================

        builder.HasOne(mo => mo.PetOwner)
            .WithMany(po => po.MedicineOrders)
            .HasForeignKey(mo => mo.PetOwnerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(mo => mo.Store)
            .WithMany(s => s.MedicineOrders)
            .HasForeignKey(mo => mo.StoreId)
            .OnDelete(DeleteBehavior.Restrict);

        // One-to-Many: MedicineOrder → MedicineOrderDetails
        builder.HasMany(mo => mo.MedicineOrderDetails)
            .WithOne(mod => mod.MedicineOrder)
            .HasForeignKey(mod => mod.MedicineOrderId)
            .OnDelete(DeleteBehavior.Cascade);  // Delete line items when order deleted
    }
}

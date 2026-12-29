// =============================================
// File: OlaVet.Infrastructure/Data/Configurations/InventoryConfiguration.cs
// Configuration for Inventory (Junction table with extra data)
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class InventoryConfiguration : IEntityTypeConfiguration<Inventory>
{
    public void Configure(EntityTypeBuilder<Inventory> builder)
    {

        builder.HasKey(i => i.InventoryId);

        // =============================================
        // PROPERTIES
        // =============================================

        builder.Property(i => i.Quantity)
            .IsRequired()
            .HasDefaultValue(0);

        builder.Property(i => i.Price)
            .HasPrecision(18, 2);

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("ck_inventories_quantity", "quantity >= 0");
            t.HasCheckConstraint("ck_inventories_price", "price > 0");
        });

        // Optimistic concurrency (xmin): two orders can't both take the last unit of stock.
        builder.Property<uint>("Version").IsRowVersion();

        // =============================================
        // UNIQUE CONSTRAINT
        // =============================================
        // A store can only have ONE inventory record per medicine
        builder.HasIndex(i => new { i.StoreId, i.MedicineId })
            .IsUnique();

        // =============================================
        // RELATIONSHIPS
        // =============================================

        builder.HasOne(i => i.Store)
            .WithMany(s => s.Inventories)
            .HasForeignKey(i => i.StoreId)
            .OnDelete(DeleteBehavior.Cascade);  // Delete inventory when store deleted

        builder.HasOne(i => i.Medicine)
            .WithMany(m => m.Inventories)
            .HasForeignKey(i => i.MedicineId)
            .OnDelete(DeleteBehavior.Restrict);  // Don't delete medicine if it's in inventory

        // =============================================
        // ADDITIONAL INDEXES
        // =============================================

        // Find all medicines in a store
        builder.HasIndex(i => i.StoreId);

        // Find which stores stock a medicine
        builder.HasIndex(i => i.MedicineId);

        // Find low stock items
        builder.HasIndex(i => i.Quantity);
    }
}

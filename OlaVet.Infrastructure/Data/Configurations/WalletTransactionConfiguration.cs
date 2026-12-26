using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class WalletTransactionConfiguration : IEntityTypeConfiguration<WalletTransaction>
{
    public void Configure(EntityTypeBuilder<WalletTransaction> builder)
    {
        builder.HasKey(wt => wt.WalletTransactionId);

        builder.Property(wt => wt.Type)
            .IsRequired()
            .HasMaxLength(20);

        builder.Property(wt => wt.Reference)
            .HasMaxLength(200);

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("ck_wallet_transactions_amount_nonzero", "amount <> 0");
            t.HasCheckConstraint("ck_wallet_transactions_balance_after", "balance_after >= 0");
        });

        // "Show my wallet history, newest first"
        builder.HasIndex(wt => new { wt.PetOwnerId, wt.CreatedAt });

        builder.HasOne(wt => wt.PetOwner)
            .WithMany(po => po.WalletTransactions)
            .HasForeignKey(wt => wt.PetOwnerId)
            .OnDelete(DeleteBehavior.Restrict); // ledger rows are never deleted
    }
}

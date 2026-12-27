using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Data.Configurations;

public class MedicalRecordConfiguration : IEntityTypeConfiguration<MedicalRecord>
{
    public void Configure(EntityTypeBuilder<MedicalRecord> builder)
    {

        builder.HasKey(mr => mr.RecordId);

        // =============================================
        // PROPERTIES
        // =============================================
        builder.Property(mr => mr.Diagnosis)
            .HasMaxLength(500);

        builder.Property(mr => mr.TreatmentDescription)
            .HasMaxLength(2000);


        builder.Property(mr => mr.RecordDate);

        // =============================================
        // CRITICAL INDEXES
        // =============================================
        // 1. Primary query: "Show me this pet's medical history"
        builder.HasIndex(mr => new { mr.PetId, mr.RecordDate });

        // 2. Filter by record type (Vaccination, Surgery, etc.)
        builder.HasIndex(mr => mr.RecordType);

        // 3. Covering Index for Medical History Timeline
        builder.HasIndex(mr => new { mr.PetId, mr.RecordType })
            .IncludeProperties(mr => new { mr.RecordDate, mr.Diagnosis });

        // =============================================
        // RELATIONSHIPS
        // =============================================
        builder.HasOne(mr => mr.Pet)
            .WithMany(p => p.MedicalRecords)
            .HasForeignKey(mr => mr.PetId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(mr => mr.PetOwner)
            .WithMany(po => po.MedicalRecords)
            .HasForeignKey(mr => mr.PetOwnerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(mr => mr.Vet)
            .WithMany(v => v.MedicalRecords)
            .HasForeignKey(mr => mr.VetId)
            .OnDelete(DeleteBehavior.SetNull); // Keep record even if vet leaves the system

        // One file per record. Removing the file leaves the record.
        builder.HasOne(mr => mr.Attachment)
            .WithOne()
            .HasForeignKey<MedicalRecord>(mr => mr.AttachmentFileId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

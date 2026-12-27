using OlaVet.Domain.Enums;

namespace OlaVet.Domain.Entities;

/// <summary>
/// One entry in a pet's medical history. A vet writes one about a patient they have seen (<see cref="VetId"/> is
/// set); an owner can also keep their own, such as a vaccination card from another clinic (<see cref="VetId"/> is
/// null). Whoever wrote it may change it.
/// </summary>
public class MedicalRecord
{
    public int RecordId { get; set; }

    // Foreign Keys
    public int PetId { get; set; }
    public int PetOwnerId { get; set; }
    public MedicalRecordType RecordType { get; set; } = MedicalRecordType.Other;

    /// <summary>The vet who wrote the record; null when the owner wrote it (or the vet has since left).</summary>
    public int? VetId { get; set; }

    // Record Details
    public DateTime RecordDate { get; set; } = DateTime.UtcNow;
    public string? Diagnosis { get; set; }
    public string? TreatmentDescription { get; set; }
    public DateTime? UpdatedAt { get; set; }

    /// <summary>An optional scan, report or prescription (PDF or image).</summary>
    public Guid? AttachmentFileId { get; set; }

    // Navigation properties
    public virtual Pet Pet { get; set; } = null!;
    public virtual PetOwner PetOwner { get; set; } = null!;
    public virtual Vet? Vet { get; set; }
    public virtual StoredFile? Attachment { get; set; }
}

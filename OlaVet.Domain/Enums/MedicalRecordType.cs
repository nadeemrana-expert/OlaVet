namespace OlaVet.Domain.Enums;

/// <summary>Kinds of medical record, as listed in docs/design/table-spec.docx.</summary>
public enum MedicalRecordType
{
    Prescription,
    Report,
    Invoice,
    Vaccination,
    Other,
}

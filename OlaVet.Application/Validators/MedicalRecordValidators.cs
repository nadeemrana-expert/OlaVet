using FluentValidation;
using OlaVet.Application.DTOs.MedicalRecord;

namespace OlaVet.Application.Validators;

public class CreateMedicalRecordValidator : AbstractValidator<CreateMedicalRecordDto>
{
    public CreateMedicalRecordValidator()
    {
        RuleFor(x => x.PetId).GreaterThan(0);
        RuleFor(x => x.RecordType).IsInEnum();
        RuleFor(x => x.Diagnosis).MaximumLength(500);
        RuleFor(x => x.TreatmentDescription).MaximumLength(2000);
        RuleFor(x => x).Must(x => !string.IsNullOrWhiteSpace(x.Diagnosis) || !string.IsNullOrWhiteSpace(x.TreatmentDescription))
            .WithName("Record").WithMessage("Give a diagnosis, a treatment, or both.");
    }
}

public class UpdateMedicalRecordValidator : AbstractValidator<UpdateMedicalRecordDto>
{
    public UpdateMedicalRecordValidator()
    {
        RuleFor(x => x.RecordType).IsInEnum();
        RuleFor(x => x.RecordDate).NotEmpty();
        RuleFor(x => x.Diagnosis).MaximumLength(500);
        RuleFor(x => x.TreatmentDescription).MaximumLength(2000);
        RuleFor(x => x).Must(x => !string.IsNullOrWhiteSpace(x.Diagnosis) || !string.IsNullOrWhiteSpace(x.TreatmentDescription))
            .WithName("Record").WithMessage("Give a diagnosis, a treatment, or both.");
    }
}

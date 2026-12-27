// =============================================
// File: OlaVet.Application/Validators/AppointmentValidators.cs
// FluentValidation validators for Appointment DTOs. Shape only: "is it in the future, inside the vet's hours,
// is the pet yours" need the clock and the database, so the services check those.
// =============================================

using FluentValidation;
using OlaVet.Application.DTOs.Appointment;
using OlaVet.Application.DTOs.Lab;

namespace OlaVet.Application.Validators;

public class CreateVetAppointmentValidator : AbstractValidator<CreateVetAppointmentDto>
{
    public CreateVetAppointmentValidator()
    {
        RuleFor(x => x.PetId)
            .GreaterThan(0).WithMessage("Pet is required");

        RuleFor(x => x.PetOwnerId)
            .GreaterThan(0).WithMessage("Owner is required");

        RuleFor(x => x.VetId)
            .GreaterThan(0).WithMessage("Vet is required");

        RuleFor(x => x.AppointmentDateTime)
            .NotEqual(default(DateTimeOffset)).WithMessage("Appointment time is required");

        RuleFor(x => x.AppointmentType)
            .IsInEnum().WithMessage("Appointment type must be Clinic or Video");

        RuleFor(x => x.Reason)
            .MaximumLength(500).WithMessage("Reason cannot exceed 500 characters");

        RuleFor(x => x.Notes)
            .MaximumLength(1000).WithMessage("Notes cannot exceed 1000 characters");
    }
}

public class CreateLabAppointmentValidator : AbstractValidator<CreateLabAppointmentDto>
{
    public CreateLabAppointmentValidator()
    {
        RuleFor(x => x.PetId)
            .GreaterThan(0).WithMessage("Pet is required");

        RuleFor(x => x.PetOwnerId)
            .GreaterThan(0).WithMessage("Owner is required");

        RuleFor(x => x.LabId)
            .GreaterThan(0).WithMessage("Lab is required");

        RuleFor(x => x.AppointmentDateTime)
            .NotEqual(default(DateTimeOffset)).WithMessage("Appointment time is required");

        RuleFor(x => x.TestIds)
            .NotEmpty().WithMessage("At least one test is required")
            .Must(ids => ids.Count <= 20).WithMessage("No more than 20 tests per appointment")
            .Must(ids => ids.All(id => id > 0)).WithMessage("Invalid test ID")
            .Must(ids => ids.Distinct().Count() == ids.Count).WithMessage("A test is listed twice");

        RuleFor(x => x.Notes)
            .MaximumLength(1000).WithMessage("Notes cannot exceed 1000 characters");
    }
}

public class UpdateAppointmentStatusValidator : AbstractValidator<UpdateAppointmentStatusDto>
{
    public UpdateAppointmentStatusValidator()
    {
        RuleFor(x => x.Status)
            .IsInEnum().WithMessage("Unknown appointment status");

        RuleFor(x => x.Notes)
            .MaximumLength(1000).WithMessage("Notes cannot exceed 1000 characters");
    }
}

public class RecordLabResultValidator : AbstractValidator<RecordLabResultDto>
{
    public RecordLabResultValidator()
    {
        RuleFor(x => x.TestResult)
            .NotEmpty().WithMessage("The result is required")
            .MaximumLength(2000).WithMessage("The result cannot exceed 2000 characters");
    }
}

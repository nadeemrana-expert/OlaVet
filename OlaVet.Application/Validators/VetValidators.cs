// =============================================
// File: OlaVet.Application/Validators/VetValidators.cs
// FluentValidation validators for Vet DTOs
// =============================================

using FluentValidation;
using OlaVet.Application.DTOs.Vet;

namespace OlaVet.Application.Validators;

public class CreateVetValidator : AbstractValidator<CreateVetDto>
{
    public CreateVetValidator()
    {
        RuleFor(x => x.VetName)
            .NotEmpty().WithMessage("Vet name is required")
            .MaximumLength(100).WithMessage("Vet name cannot exceed 100 characters");
        
        RuleFor(x => x.Specialization)
            .NotEmpty().WithMessage("Specialization is required")
            .MaximumLength(100).WithMessage("Specialization cannot exceed 100 characters");
        
        RuleFor(x => x.ClinicLocation)
            .NotEmpty().WithMessage("Clinic location is required")
            .MaximumLength(300).WithMessage("Clinic location cannot exceed 300 characters");
        
        RuleFor(x => x.Fee)
            .GreaterThan(0).WithMessage("Fee must be greater than 0")
            .LessThanOrEqualTo(100000).WithMessage("Fee cannot exceed 100,000");
        
        RuleFor(x => x.ContactNumber)
            .NotEmpty().WithMessage("Contact number is required")
            .Matches(@"^\+?[\d\-\s]+$").WithMessage("Invalid phone number format")
            .MaximumLength(20).WithMessage("Contact number cannot exceed 20 characters");
        
        RuleFor(x => x.Email)
            .EmailAddress().When(x => !string.IsNullOrEmpty(x.Email))
            .WithMessage("Invalid email format");
        
        RuleFor(x => x.YearsOfExperience)
            .InclusiveBetween(0, 60).When(x => x.YearsOfExperience.HasValue)
            .WithMessage("Years of experience must be between 0 and 60");
        
        RuleFor(x => x.LicenseNumber)
            .MaximumLength(50).WithMessage("License number cannot exceed 50 characters");
    }
}

public class UpdateVetValidator : AbstractValidator<UpdateVetDto>
{
    public UpdateVetValidator()
    {
        RuleFor(x => x.VetName)
            .NotEmpty().WithMessage("Vet name is required")
            .MaximumLength(100).WithMessage("Vet name cannot exceed 100 characters");
        
        RuleFor(x => x.Specialization)
            .NotEmpty().WithMessage("Specialization is required")
            .MaximumLength(100).WithMessage("Specialization cannot exceed 100 characters");
        
        RuleFor(x => x.ClinicLocation)
            .NotEmpty().WithMessage("Clinic location is required")
            .MaximumLength(300).WithMessage("Clinic location cannot exceed 300 characters");
        
        RuleFor(x => x.Fee)
            .GreaterThan(0).WithMessage("Fee must be greater than 0")
            .LessThanOrEqualTo(100000).WithMessage("Fee cannot exceed 100,000");
        
        RuleFor(x => x.ContactNumber)
            .NotEmpty().WithMessage("Contact number is required")
            .Matches(@"^\+?[\d\-\s]+$").WithMessage("Invalid phone number format")
            .MaximumLength(20).WithMessage("Contact number cannot exceed 20 characters");
        
        RuleFor(x => x.Email)
            .EmailAddress().When(x => !string.IsNullOrEmpty(x.Email))
            .WithMessage("Invalid email format");
    }
}

public class ReplaceAvailabilityValidator : AbstractValidator<ReplaceAvailabilityDto>
{
    public ReplaceAvailabilityValidator()
    {
        RuleFor(x => x.Windows)
            .Must(w => w.Count <= 28).WithMessage("No more than 28 windows a week");

        RuleForEach(x => x.Windows).ChildRules(window =>
        {
            window.RuleFor(w => w.DayOfWeek).IsInEnum().WithMessage("Unknown day of the week");
            window.RuleFor(w => w.SlotDurationMinutes)
                .InclusiveBetween(10, 240).WithMessage("Slots are 10 to 240 minutes long");
            window.RuleFor(w => w)
                .Must(w => w.StartTime < w.EndTime).WithMessage("A window must end after it starts")
                .Must(w => (w.EndTime - w.StartTime).TotalMinutes >= w.SlotDurationMinutes)
                .WithMessage("A window must fit at least one slot");
        });

        RuleFor(x => x.Windows)
            .Must(NotOverlap).WithMessage("Windows on the same day overlap");
    }

    private static bool NotOverlap(List<AvailabilityWindowDto> windows) =>
        windows.GroupBy(w => w.DayOfWeek).All(day =>
        {
            var ordered = day.OrderBy(w => w.StartTime).ToList();
            return ordered.Zip(ordered.Skip(1)).All(pair => pair.First.EndTime <= pair.Second.StartTime);
        });
}

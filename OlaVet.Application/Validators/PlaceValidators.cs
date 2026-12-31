using FluentValidation;
using OlaVet.Application.DTOs.Lab;
using OlaVet.Application.DTOs.Store;

namespace OlaVet.Application.Validators;

public class SaveLabValidator : AbstractValidator<SaveLabDto>
{
    /// <summary>Below 100: a booking is a payment, and there are none of nothing.</summary>
    public const int MaxDiscount = 90;

    public SaveLabValidator()
    {
        RuleFor(x => x.LabName).NotEmpty().WithMessage("The name is required").MaximumLength(100);
        RuleFor(x => x.Specialization).NotEmpty().WithMessage("The specialization is required").MaximumLength(200);
        RuleFor(x => x.LabAddress).NotEmpty().WithMessage("The address is required").MaximumLength(300);
        RuleFor(x => x.ContactNumber).PhoneNumber();
        RuleFor(x => x.Discount)
            .InclusiveBetween(0, MaxDiscount).WithMessage($"The discount must be between 0 and {MaxDiscount} percent")
            .Must(d => decimal.Round(d, 2) == d).WithMessage("The discount can have at most two decimals");
    }
}

public class SaveStoreValidator : AbstractValidator<SaveStoreDto>
{
    public SaveStoreValidator()
    {
        RuleFor(x => x.StoreName).NotEmpty().WithMessage("The name is required").MaximumLength(150);
        RuleFor(x => x.StoreAddress).NotEmpty().WithMessage("The address is required").MaximumLength(300);
        RuleFor(x => x.ContactNumber).PhoneNumber();
        RuleFor(x => x.OpeningTime).NotNull().WithMessage("Say when it opens");
        RuleFor(x => x.ClosingTime).NotNull().WithMessage("Say when it closes")
            .NotEqual(x => x.OpeningTime).WithMessage("It can't close at the time it opens");
    }
}

internal static class PhoneRules
{
    public static void PhoneNumber<T>(this IRuleBuilder<T, string> rule) => rule
        .NotEmpty().WithMessage("The phone number is required")
        .Matches(@"^\s*\+?[\d\-\s]+$").WithMessage("Invalid phone number format")
        .MaximumLength(20).WithMessage("The phone number cannot exceed 20 characters");
}

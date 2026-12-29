using FluentValidation;
using OlaVet.Application.DTOs.Catalogue;
using OlaVet.Application.DTOs.Lab;
using OlaVet.Application.DTOs.Store;

namespace OlaVet.Application.Validators;

public class UpdateInventoryValidator : AbstractValidator<UpdateInventoryDto>
{
    public const int MaxQuantity = 100_000;

    public UpdateInventoryValidator()
    {
        RuleFor(x => x.Quantity).InclusiveBetween(0, MaxQuantity).WithMessage("The quantity must be between 0 and 100,000");
        RuleFor(x => x.ExpectedQuantity).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Price).Amount("price");
    }
}

public class UpdateLabTestSettingValidator : AbstractValidator<UpdateLabTestSettingDto>
{
    public UpdateLabTestSettingValidator() => RuleFor(x => x.Fee).Amount("fee");
}

public class SaveMedicineValidator : AbstractValidator<SaveMedicineDto>
{
    public SaveMedicineValidator()
    {
        RuleFor(x => x.MedicineName).NotEmpty().WithMessage("The name is required").MaximumLength(150);
        RuleFor(x => x.Mg).InclusiveBetween(1, 100_000).WithMessage("The strength must be between 1 and 100,000 mg");
        RuleFor(x => (decimal?)x.Price).Amount("price").OverridePropertyName(nameof(SaveMedicineDto.Price));
        RuleFor(x => x.Manufacturer).MaximumLength(100);
        RuleFor(x => x.Description).MaximumLength(500);
    }
}

public class SaveLabTestValidator : AbstractValidator<SaveLabTestDto>
{
    public SaveLabTestValidator()
    {
        RuleFor(x => x.LabTestName).NotEmpty().WithMessage("The name is required").MaximumLength(150);
        RuleFor(x => x.LabTestType).MaximumLength(100);
        RuleFor(x => x.LabTestDescription).MaximumLength(500);
        RuleFor(x => (decimal?)x.TestFee).Amount("fee").OverridePropertyName(nameof(SaveLabTestDto.TestFee));
        RuleFor(x => x.TurnaroundTimeHours).InclusiveBetween(1, 24 * 60).WithMessage("The turnaround must be between 1 hour and 60 days");
    }
}

internal static class AmountRules
{
    /// <summary>An optional amount of money: positive, at most a million, and in whole paisa.</summary>
    public static IRuleBuilderOptions<T, decimal?> Amount<T>(this IRuleBuilder<T, decimal?> rule, string name) => rule
        .Must(v => v is null or (> 0 and <= 1_000_000)).WithMessage($"The {name} must be more than 0 and at most 1,000,000")
        .Must(v => v is null || decimal.Round(v.Value, 2) == v).WithMessage($"The {name} can have at most two decimals");
}

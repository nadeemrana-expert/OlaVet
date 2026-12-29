using FluentValidation;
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

internal static class AmountRules
{
    /// <summary>An optional amount of money: positive, at most a million, and in whole paisa.</summary>
    public static void Amount<T>(this IRuleBuilder<T, decimal?> rule, string name) => rule
        .Must(v => v is null or (> 0 and <= 1_000_000)).WithMessage($"The {name} must be more than 0 and at most 1,000,000")
        .Must(v => v is null || decimal.Round(v.Value, 2) == v).WithMessage($"The {name} can have at most two decimals");
}

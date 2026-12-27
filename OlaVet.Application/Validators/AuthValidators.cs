// =============================================
// File: OlaVet.Application/Validators/AuthValidators.cs
// FluentValidation validators for auth DTOs
// =============================================

using FluentValidation;
using OlaVet.Application.DTOs.Auth;
using OlaVet.Application.Security;

namespace OlaVet.Application.Validators;

/// <summary>Rules shared by every validator that accepts a password, name or phone number.</summary>
internal static class AuthRules
{
    /// <summary>The password policy, defined once for registration, password change and staff accounts.</summary>
    public static IRuleBuilderOptions<T, string> StrongPassword<T>(this IRuleBuilder<T, string> rule) => rule
        .NotEmpty().WithMessage("Password is required")
        .MinimumLength(8).WithMessage("Password must be at least 8 characters")
        // BCrypt only uses the first 72 bytes; a cap also stops multi-megabyte "passwords".
        .MaximumLength(72).WithMessage("Password cannot exceed 72 characters")
        .Matches("[A-Z]").WithMessage("Password must contain at least one uppercase letter")
        .Matches("[a-z]").WithMessage("Password must contain at least one lowercase letter")
        .Matches("[0-9]").WithMessage("Password must contain at least one digit")
        .Matches("[^a-zA-Z0-9]").WithMessage("Password must contain at least one special character");

    /// <summary>Letters in any script (so "Zoë" and names written in Urdu work), spaces, apostrophes, dots, hyphens.</summary>
    public static IRuleBuilderOptions<T, string> PersonName<T>(this IRuleBuilder<T, string> rule, string label) => rule
        .NotEmpty().WithMessage($"{label} is required")
        .MaximumLength(100).WithMessage($"{label} cannot exceed 100 characters")
        .Matches(@"^[\p{L}\p{M}\s'.-]+$").WithMessage($"{label} contains invalid characters");

    public static IRuleBuilderOptions<T, string> EmailAddressRule<T>(this IRuleBuilder<T, string> rule) => rule
        .NotEmpty().WithMessage("Email is required")
        .EmailAddress().WithMessage("Invalid email format")
        .MaximumLength(256).WithMessage("Email cannot exceed 256 characters");

    // The hyphen goes last in the character class: "[\d\s-()]" is read as a range starting at \s and throws.
    public const string PhonePattern = @"^\+?[\d\s()-]{7,20}$";
}

public class RegisterDtoValidator : AbstractValidator<RegisterDto>
{
    public RegisterDtoValidator()
    {
        RuleFor(x => x.Email).EmailAddressRule();
        RuleFor(x => x.Password).StrongPassword();
        RuleFor(x => x.ConfirmPassword).Equal(x => x.Password).WithMessage("Passwords do not match");
        RuleFor(x => x.FirstName).PersonName("First name");
        RuleFor(x => x.LastName).PersonName("Last name");
        RuleFor(x => x.PhoneNumber)
            .Matches(AuthRules.PhonePattern).When(x => !string.IsNullOrEmpty(x.PhoneNumber))
            .WithMessage("Invalid phone number format");
    }
}

public class LoginDtoValidator : AbstractValidator<LoginDto>
{
    public LoginDtoValidator()
    {
        // Deliberately no password-policy rules here: login must accept whatever was set before a policy change.
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email is required")
            .EmailAddress().WithMessage("Invalid email format");

        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("Password is required");
    }
}

public class ChangePasswordDtoValidator : AbstractValidator<ChangePasswordDto>
{
    public ChangePasswordDtoValidator()
    {
        RuleFor(x => x.CurrentPassword).NotEmpty().WithMessage("Current password is required");
        RuleFor(x => x.NewPassword)
            .StrongPassword()
            .NotEqual(x => x.CurrentPassword).WithMessage("New password must be different from current password");
        RuleFor(x => x.ConfirmNewPassword).Equal(x => x.NewPassword).WithMessage("Passwords do not match");
    }
}

public class CreateStaffAccountDtoValidator : AbstractValidator<CreateStaffAccountDto>
{
    private static readonly string[] StaffRoles = [RoleNames.Vet, RoleNames.LabTechnician, RoleNames.StoreManager];

    public CreateStaffAccountDtoValidator()
    {
        RuleFor(x => x.Email).EmailAddressRule();
        RuleFor(x => x.Password).StrongPassword();
        RuleFor(x => x.FirstName).PersonName("First name");
        RuleFor(x => x.LastName).PersonName("Last name");
        RuleFor(x => x.PhoneNumber)
            .Matches(AuthRules.PhonePattern).When(x => !string.IsNullOrEmpty(x.PhoneNumber))
            .WithMessage("Invalid phone number format");
        RuleFor(x => x.Role)
            .Must(role => StaffRoles.Contains(role))
            .WithMessage($"Role must be one of: {string.Join(", ", StaffRoles)}");
        RuleFor(x => x.EntityId)
            .NotNull().GreaterThan(0)
            .WithMessage("EntityId is required: the VetId, LabId or StoreId this account belongs to");
    }
}

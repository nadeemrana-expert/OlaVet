using FluentValidation;
using OlaVet.Application.DTOs.Review;

namespace OlaVet.Application.Validators;

public class SaveReviewValidator : AbstractValidator<SaveReviewDto>
{
    public SaveReviewValidator()
    {
        RuleFor(x => x.Rating)
            .InclusiveBetween(1, 5).WithMessage("Rating must be between 1 and 5");

        RuleFor(x => x.Comments)
            .MaximumLength(1000).WithMessage("Comments cannot exceed 1000 characters");
    }
}

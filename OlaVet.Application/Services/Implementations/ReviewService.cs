using Microsoft.Extensions.Logging;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.Mappings;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class ReviewService(IUnitOfWork unitOfWork, ICurrentUser currentUser, TimeProvider clock, ILogger<ReviewService> logger)
    : IReviewService
{
    public async Task<Result<ReviewDto>> CreateAsync(ReviewTarget target, int id, SaveReviewDto dto, CancellationToken ct = default)
    {
        var subject = await LoadAsync(target, id);
        if (Refuse(subject, target, id, writing: true) is { } refused)
        {
            return refused.As<ReviewDto>();
        }

        if (!subject!.IsFinished)
        {
            return Result<ReviewDto>.Failure($"You can review the {subject.Noun} once it's {subject.FinishedWord}.", ErrorType.Validation);
        }

        if (subject.Review is not null)
        {
            return Result<ReviewDto>.Conflict($"You've already reviewed this {subject.Noun}; edit your review instead.");
        }

        // The unique index on the appointment or order still catches two submissions racing (409).
        var review = subject.Add();
        Fill(review, dto);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("{Target} review added for {Noun} {Id}, rating {Rating}", target, subject.Noun, id, dto.Rating);
        return subject.ToDto();
    }

    public async Task<Result<ReviewDto>> UpdateAsync(ReviewTarget target, int id, SaveReviewDto dto, CancellationToken ct = default)
    {
        var subject = await LoadAsync(target, id);
        if (Refuse(subject, target, id, writing: true) is { } refused)
        {
            return refused.As<ReviewDto>();
        }

        if (subject!.Review is not { } review)
        {
            return Result<ReviewDto>.NotFound($"This {subject.Noun} hasn't been reviewed yet.");
        }

        Fill(review, dto);
        await unitOfWork.SaveChangesAsync(ct);
        return subject.ToDto();
    }

    public async Task<Result> DeleteAsync(ReviewTarget target, int id, CancellationToken ct = default)
    {
        var subject = await LoadAsync(target, id);
        if (Refuse(subject, target, id, writing: false) is { } refused)
        {
            return refused;
        }

        if (subject!.Review is null)
        {
            return Result.NotFound($"This {subject.Noun} hasn't been reviewed yet.");
        }

        subject.Remove();
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("{Target} review of {Noun} {Id} deleted by user {UserId}", target, subject.Noun, id, currentUser.UserId);
        return Result.Success();
    }

    // ------------------------------------------------------------------ helpers

    /// <summary>What a review is attached to, and how to reach its review, whatever the target.</summary>
    private sealed record Subject(
        int PetOwnerId, bool IsFinished, string Noun, string FinishedWord,
        IReview? Review, Func<IReview> Add, Action Remove, Func<ReviewDto> ToDto);

    private async Task<Subject?> LoadAsync(ReviewTarget target, int id)
    {
        switch (target)
        {
            case ReviewTarget.Vet:
                var vet = await unitOfWork.VetAppointments.GetWithDetailsAsync(id);
                return vet is null ? null : new Subject(
                    vet.PetOwnerId, vet.Status == AppointmentStatus.Completed, "appointment", "completed", vet.VetReview,
                    () => vet.VetReview = new VetReview { PetOwnerId = vet.PetOwnerId, VetId = vet.VetId, PetOwner = vet.PetOwner },
                    () => vet.VetReview = null, // a review without its appointment is an orphan, so EF deletes it
                    () => vet.VetReview!.ToDto());

            case ReviewTarget.Lab:
                var lab = await unitOfWork.LabAppointments.GetWithDetailsAsync(id);
                return lab is null ? null : new Subject(
                    lab.PetOwnerId, lab.Status == AppointmentStatus.Completed, "appointment", "completed", lab.LabReview,
                    () => lab.LabReview = new LabReview { PetOwnerId = lab.PetOwnerId, LabId = lab.LabId, PetOwner = lab.PetOwner },
                    () => lab.LabReview = null,
                    () => lab.LabReview!.ToDto());

            default:
                var order = await unitOfWork.MedicineOrders.GetWithDetailsAsync(id);
                return order is null ? null : new Subject(
                    order.PetOwnerId, order.Status == OrderStatus.Delivered, "order", "delivered", order.StoreReview,
                    () => order.StoreReview = new StoreReview { PetOwnerId = order.PetOwnerId, StoreId = order.StoreId, PetOwner = order.PetOwner },
                    () => order.StoreReview = null,
                    () => order.StoreReview!.ToDto());
        }
    }

    /// <summary>
    /// Only the pet owner writes a review; the owner or an admin (moderation) may delete it. Anyone else is told
    /// the appointment or order doesn't exist, as elsewhere.
    /// </summary>
    private Result? Refuse(Subject? subject, ReviewTarget target, int id, bool writing)
    {
        var isOwner = subject is not null && currentUser.IsPetOwner() && currentUser.PetOwnerId == subject.PetOwnerId;
        if (subject is null || !(isOwner || currentUser.IsAdmin()))
        {
            return Result.NotFound(target == ReviewTarget.Store ? $"Order with ID {id} not found" : $"{target} appointment with ID {id} not found");
        }

        return writing && !isOwner ? Result.Forbidden("Only the pet owner can write this review.") : null;
    }

    private void Fill(IReview review, SaveReviewDto dto)
    {
        review.Rating = dto.Rating;
        review.Comments = string.IsNullOrWhiteSpace(dto.Comments) ? null : dto.Comments.Trim();
        review.ReviewDateTime = clock.GetUtcNow().UtcDateTime;
    }
}

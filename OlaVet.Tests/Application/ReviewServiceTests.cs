using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Implementations;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Repositories;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Application;

public sealed class ReviewServiceTests : IDisposable
{
    private static readonly DateTimeOffset Now = new(2026, 1, 5, 5, 0, 0, TimeSpan.Zero);

    private readonly OlaVetDbContext _db = new(new DbContextOptionsBuilder<OlaVetDbContext>()
        .UseInMemoryDatabase($"reviews-{Guid.NewGuid()}").Options);

    private readonly PetOwner _ann = new() { OwnerName = "Ann", Email = "a@x", ContactNumber = "1" };
    private readonly PetOwner _bob = new() { OwnerName = "Bob", Email = "b@x", ContactNumber = "2" };
    private readonly Vet _ali = new() { VetName = "Dr Ali", ContactNumber = "1" };
    private readonly Lab _lab = new() { LabName = "City Lab", ContactNumber = "1" };
    private readonly Store _store = new() { StoreName = "Pharmacy", ContactNumber = "1" };
    private readonly VetAppointment _done;
    private readonly VetAppointment _upcoming;
    private readonly LabAppointment _labDone;
    private readonly MedicineOrder _delivered;
    private readonly MedicineOrder _pending;

    public ReviewServiceTests()
    {
        var rex = new Pet { Name = "Rex", Species = "Dog", PetOwner = _ann };
        _done = new VetAppointment { Pet = rex, PetOwner = _ann, Vet = _ali, Status = AppointmentStatus.Completed };
        _upcoming = new VetAppointment { Pet = rex, PetOwner = _ann, Vet = _ali, Status = AppointmentStatus.Confirmed };
        _labDone = new LabAppointment { Pet = rex, PetOwner = _ann, Lab = _lab, Status = AppointmentStatus.Completed };
        _delivered = new MedicineOrder { PetOwner = _ann, Store = _store, Status = OrderStatus.Delivered };
        _pending = new MedicineOrder { PetOwner = _ann, Store = _store, Status = OrderStatus.Pending };
        _db.AddRange(_ann, _bob, _done, _upcoming, _labDone, _delivered, _pending);
        _db.SaveChanges();
    }

    public void Dispose() => _db.Dispose();

    private ReviewService As(ICurrentUser user) =>
        new(new UnitOfWork(_db), user, new FixedClock(Now), NullLogger<ReviewService>.Instance);

    private static SaveReviewDto Stars(int rating, string? comments = null) => new() { Rating = rating, Comments = comments };

    [Fact]
    public async Task TheOwner_ReviewsACompletedAppointment_Once()
    {
        var ann = As(FakeCurrentUser.Owner(_ann.PetOwnerId));

        var review = (await ann.CreateAsync(ReviewTarget.Vet, _done.VetAppointmentId, Stars(5, "  Very gentle with Rex  "))).Data!;
        review.Should().BeEquivalentTo(new { Rating = 5, Comments = "Very gentle with Rex", OwnerName = "Ann", ReviewDateTime = Now.UtcDateTime });

        (await ann.CreateAsync(ReviewTarget.Vet, _done.VetAppointmentId, Stars(1))).ErrorType.Should().Be(ErrorType.Conflict);
        (await _db.VetReviews.SingleAsync()).VetId.Should().Be(_ali.VetId, "the review counts towards the vet's rating");
    }

    [Fact]
    public async Task OnlyFinishedAppointmentsAndOrders_CanBeReviewed()
    {
        var ann = As(FakeCurrentUser.Owner(_ann.PetOwnerId));

        (await ann.CreateAsync(ReviewTarget.Vet, _upcoming.VetAppointmentId, Stars(4))).ErrorType.Should().Be(ErrorType.Validation);
        (await ann.CreateAsync(ReviewTarget.Store, _pending.MedicineOrderId, Stars(4))).Error.Should().Contain("delivered");

        (await ann.CreateAsync(ReviewTarget.Lab, _labDone.LabAppointmentId, Stars(4))).IsSuccess.Should().BeTrue();
        (await ann.CreateAsync(ReviewTarget.Store, _delivered.MedicineOrderId, Stars(3))).Data!.Rating.Should().Be(3);
        (await _db.StoreReviews.SingleAsync()).StoreId.Should().Be(_store.StoreId);
    }

    [Fact]
    public async Task OnlyThePetOwner_WritesTheReview()
    {
        (await As(FakeCurrentUser.Owner(_bob.PetOwnerId)).CreateAsync(ReviewTarget.Vet, _done.VetAppointmentId, Stars(1)))
            .ErrorType.Should().Be(ErrorType.NotFound, "someone else's appointment looks missing");
        (await As(FakeCurrentUser.Vet(_ali.VetId)).CreateAsync(ReviewTarget.Vet, _done.VetAppointmentId, Stars(5)))
            .ErrorType.Should().Be(ErrorType.NotFound, "a vet can't review themselves");
        (await As(FakeCurrentUser.Admin()).CreateAsync(ReviewTarget.Vet, _done.VetAppointmentId, Stars(5)))
            .ErrorType.Should().Be(ErrorType.Forbidden);
        (await _db.VetReviews.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task TheOwner_EditsOrDeletesTheirReview_AndAnAdminCanDeleteIt()
    {
        var ann = As(FakeCurrentUser.Owner(_ann.PetOwnerId));
        (await ann.UpdateAsync(ReviewTarget.Vet, _done.VetAppointmentId, Stars(2))).ErrorType.Should().Be(ErrorType.NotFound);
        await ann.CreateAsync(ReviewTarget.Vet, _done.VetAppointmentId, Stars(2));

        (await ann.UpdateAsync(ReviewTarget.Vet, _done.VetAppointmentId, Stars(4, "Better on reflection"))).Data!.Rating.Should().Be(4);
        (await As(FakeCurrentUser.Owner(_bob.PetOwnerId)).DeleteAsync(ReviewTarget.Vet, _done.VetAppointmentId))
            .ErrorType.Should().Be(ErrorType.NotFound);
        (await ann.DeleteAsync(ReviewTarget.Vet, _done.VetAppointmentId)).IsSuccess.Should().BeTrue();
        (await _db.VetReviews.CountAsync()).Should().Be(0);

        await ann.CreateAsync(ReviewTarget.Vet, _done.VetAppointmentId, Stars(1, "Spam"));
        (await As(FakeCurrentUser.Admin()).DeleteAsync(ReviewTarget.Vet, _done.VetAppointmentId)).IsSuccess.Should().BeTrue("admins moderate");
        (await _db.VetReviews.CountAsync()).Should().Be(0);
    }
}

using FluentAssertions;
using OlaVet.Domain.Enums;

namespace OlaVet.Tests.Domain;

public class StatusTransitionsTests
{
    [Theory]
    [InlineData(AppointmentStatus.Pending, AppointmentStatus.Confirmed)]
    [InlineData(AppointmentStatus.Pending, AppointmentStatus.Rejected)]
    [InlineData(AppointmentStatus.Pending, AppointmentStatus.Cancelled)]
    [InlineData(AppointmentStatus.Confirmed, AppointmentStatus.Completed)]
    [InlineData(AppointmentStatus.Confirmed, AppointmentStatus.Cancelled)]
    [InlineData(AppointmentStatus.Confirmed, AppointmentStatus.NoShow)]
    public void Appointment_AllowsDocumentedTransitions(AppointmentStatus from, AppointmentStatus to) =>
        from.CanTransitionTo(to).Should().BeTrue();

    [Theory]
    [InlineData(AppointmentStatus.Pending, AppointmentStatus.Completed)]   // must be confirmed first
    [InlineData(AppointmentStatus.Completed, AppointmentStatus.Cancelled)] // finished is final
    [InlineData(AppointmentStatus.Cancelled, AppointmentStatus.Confirmed)] // no resurrection
    [InlineData(AppointmentStatus.Rejected, AppointmentStatus.Pending)]
    [InlineData(AppointmentStatus.Confirmed, AppointmentStatus.Confirmed)] // not a change
    public void Appointment_RejectsInvalidTransitions(AppointmentStatus from, AppointmentStatus to) =>
        from.CanTransitionTo(to).Should().BeFalse();

    [Theory]
    [InlineData(OrderStatus.Pending, OrderStatus.Confirmed, true)]
    [InlineData(OrderStatus.Confirmed, OrderStatus.Dispatched, true)]
    [InlineData(OrderStatus.Dispatched, OrderStatus.Delivered, true)]
    [InlineData(OrderStatus.Pending, OrderStatus.Cancelled, true)]
    [InlineData(OrderStatus.Confirmed, OrderStatus.Cancelled, true)]
    [InlineData(OrderStatus.Dispatched, OrderStatus.Cancelled, false)] // too late once it has left the store
    [InlineData(OrderStatus.Delivered, OrderStatus.Cancelled, false)]
    [InlineData(OrderStatus.Pending, OrderStatus.Delivered, false)]
    public void Order_FollowsLifecycle(OrderStatus from, OrderStatus to, bool allowed) =>
        from.CanTransitionTo(to).Should().Be(allowed);

    [Fact]
    public void EveryStatus_HasATransitionEntry()
    {
        // Guards against adding an enum member and forgetting to define its transitions.
        foreach (var status in Enum.GetValues<AppointmentStatus>())
        {
            var act = () => status.CanTransitionTo(AppointmentStatus.Cancelled);
            act.Should().NotThrow();
        }

        Enum.GetValues<AppointmentStatus>()
            .Where(s => s is AppointmentStatus.Pending or AppointmentStatus.Confirmed)
            .Should().OnlyContain(s => s.IsActive());
    }
}

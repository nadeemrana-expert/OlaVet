namespace OlaVet.Domain.Enums;

/// <summary>
/// The allowed status changes for appointments and orders: a small state machine kept in the domain so
/// every caller (controllers, services, background jobs) enforces the same lifecycle.
/// </summary>
public static class StatusTransitions
{
    private static readonly Dictionary<AppointmentStatus, AppointmentStatus[]> AppointmentFlow = new()
    {
        [AppointmentStatus.Pending] = [AppointmentStatus.Confirmed, AppointmentStatus.Rejected, AppointmentStatus.Cancelled],
        [AppointmentStatus.Confirmed] = [AppointmentStatus.Completed, AppointmentStatus.Cancelled, AppointmentStatus.NoShow],
        [AppointmentStatus.Completed] = [],
        [AppointmentStatus.Cancelled] = [],
        [AppointmentStatus.Rejected] = [],
        [AppointmentStatus.NoShow] = [],
    };

    private static readonly Dictionary<OrderStatus, OrderStatus[]> OrderFlow = new()
    {
        [OrderStatus.Pending] = [OrderStatus.Confirmed, OrderStatus.Cancelled],
        [OrderStatus.Confirmed] = [OrderStatus.Dispatched, OrderStatus.Cancelled],
        [OrderStatus.Dispatched] = [OrderStatus.Delivered],
        [OrderStatus.Delivered] = [],
        [OrderStatus.Cancelled] = [],
    };

    public static bool CanTransitionTo(this AppointmentStatus from, AppointmentStatus to) =>
        AppointmentFlow.TryGetValue(from, out var next) && next.Contains(to);

    public static bool CanTransitionTo(this OrderStatus from, OrderStatus to) =>
        OrderFlow.TryGetValue(from, out var next) && next.Contains(to);

    /// <summary>Appointments in these states occupy their time slot.</summary>
    public static bool IsActive(this AppointmentStatus status) =>
        status is AppointmentStatus.Pending or AppointmentStatus.Confirmed;
}

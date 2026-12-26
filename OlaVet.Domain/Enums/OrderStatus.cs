namespace OlaVet.Domain.Enums;

/// <summary>
/// Lifecycle of a medicine order.
/// <code>
/// Pending ──► Confirmed ──► Dispatched ──► Delivered
///    └───────────┴──► Cancelled   (only before dispatch)
/// </code>
/// </summary>
public enum OrderStatus
{
    /// <summary>Placed by the owner, not yet accepted by the store.</summary>
    Pending,

    /// <summary>Accepted by the store; stock has been reserved.</summary>
    Confirmed,

    Dispatched,
    Delivered,
    Cancelled,
}

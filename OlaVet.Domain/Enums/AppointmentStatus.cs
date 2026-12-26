namespace OlaVet.Domain.Enums;

/// <summary>
/// Lifecycle of a vet or lab appointment.
/// <code>
/// Pending ──► Confirmed ──► Completed
///    │            ├────────► NoShow
///    │            └────────► Cancelled
///    ├──► Rejected   (provider declines the request)
///    └──► Cancelled  (owner withdraws the request)
/// </code>
/// Stored as text, so the values in the database stay readable and never depend on enum ordinals.
/// </summary>
public enum AppointmentStatus
{
    /// <summary>Requested by the owner, waiting for the vet or lab to accept.</summary>
    Pending,

    /// <summary>Accepted by the provider; the slot is booked.</summary>
    Confirmed,

    Completed,
    Cancelled,

    /// <summary>Declined by the provider.</summary>
    Rejected,

    /// <summary>The owner did not attend a confirmed appointment.</summary>
    NoShow,
}

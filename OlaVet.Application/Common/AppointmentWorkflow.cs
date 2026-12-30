using OlaVet.Domain.Enums;

namespace OlaVet.Application.Common;

/// <summary>
/// Who may move a vet or lab appointment to which status, and when. The allowed transitions themselves are
/// <see cref="StatusTransitions"/>; this adds the people and the clock.
/// <list type="bullet">
/// <item>The provider (the appointment's vet, a technician of its lab) or an admin confirms, rejects,
/// completes or marks a no-show. Completed and no-show only once the appointment has started.</item>
/// <item>The pet's owner may cancel, until the appointment starts; the provider may cancel at any time.</item>
/// <item>Rejected and cancelled appointments are refunded; a no-show keeps the payment.</item>
/// </list>
/// </summary>
internal static class AppointmentWorkflow
{
    /// <returns>Null when the change is allowed; otherwise why not.</returns>
    public static Result? Check(AppointmentStatus from, AppointmentStatus to, DateTime startsAtUtc, DateTime nowUtc,
        bool isProvider, bool isOwner, string provider)
    {
        if (from != to && !from.CanTransitionTo(to))
        {
            return Result.Conflict(from switch
            {
                AppointmentStatus.Pending => "This visit hasn't been confirmed yet.",
                AppointmentStatus.Confirmed => "This visit is already confirmed. It can still be cancelled.",
                AppointmentStatus.Cancelled => "This visit has already been cancelled.",
                AppointmentStatus.Rejected => "This visit has already been declined.",
                _ => "This visit has already been closed.",
            });
        }

        var mayDo = to switch
        {
            AppointmentStatus.Cancelled => isProvider || isOwner,
            AppointmentStatus.Confirmed or AppointmentStatus.Rejected or AppointmentStatus.Completed or AppointmentStatus.NoShow => isProvider,
            _ => false, // nothing goes back to Pending
        };
        if (!mayDo)
        {
            return Result.Forbidden(isOwner ? $"Only the {provider} can do that." : "You can't change this visit.");
        }

        if (from == to)
        {
            return null;
        }

        if (to is AppointmentStatus.Completed or AppointmentStatus.NoShow && startsAtUtc > nowUtc)
        {
            return Result.Failure("The visit hasn't started yet, so it can't be closed.", ErrorType.Validation);
        }

        if (to == AppointmentStatus.Cancelled && !isProvider && startsAtUtc <= nowUtc)
        {
            return Result.Failure($"The visit has already started. Call the {provider} to cancel it.", ErrorType.Validation);
        }

        return null;
    }

    /// <summary>What a note added with this status starts with, in the words the app has for it.</summary>
    public static string NoteLabel(AppointmentStatus to) => to switch
    {
        AppointmentStatus.Rejected => "Declined",
        AppointmentStatus.NoShow => "No-show",
        _ => to.ToString(),
    };

    /// <summary>Whether moving to this status gives the payment back.</summary>
    public static bool Refunds(AppointmentStatus to) => to is AppointmentStatus.Rejected or AppointmentStatus.Cancelled;

    /// <summary>The statuses of an appointment that wasn't called off, whether or not it has taken place yet.</summary>
    public static readonly AppointmentStatus[] TakesPlace =
        [AppointmentStatus.Pending, AppointmentStatus.Confirmed, AppointmentStatus.Completed, AppointmentStatus.NoShow];
}

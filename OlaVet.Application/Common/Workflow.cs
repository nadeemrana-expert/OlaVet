using System.Globalization;

namespace OlaVet.Application.Common;

/// <summary>Small helpers shared by the appointment and order workflows.</summary>
internal static class Workflow
{
    public const int MaxNotesLength = 1000; // matches the notes columns

    /// <summary>A unique id for a wallet payment, e.g. "VET-3f2b…".</summary>
    public static string NewTransactionId(string prefix) => $"{prefix}-{Guid.NewGuid():N}";

    /// <summary>
    /// Why an owner who agreed to <paramref name="expected"/> can't be charged <paramref name="total"/>; null when
    /// they can. Prices may change while someone fills in a booking or an order.
    /// </summary>
    public static string? PriceChanged(decimal? expected, decimal total) => expected is { } agreed && agreed != total
        ? $"The price has changed from {Money(agreed)} to {Money(total)}. Check it and try again."
        : null;

    /// <summary>
    /// Adds a status note on a new line ("Declined: the vet is away"). False when the result wouldn't fit the
    /// column; a blank note leaves the notes as they are.
    /// </summary>
    public static bool TryAppendNote(string? notes, string label, string? note, out string? result)
    {
        result = notes;
        if (string.IsNullOrWhiteSpace(note))
        {
            return true;
        }

        var line = $"{label}: {note.Trim()}";
        result = string.IsNullOrEmpty(notes) ? line : $"{notes}\n{line}";
        return result.Length <= MaxNotesLength;
    }

    /// <summary>"Rs 1,500", or "Rs 1,234.50" when there are paisa: as the app writes it, whatever the server's culture.</summary>
    public static string Money(decimal amount) =>
        "Rs " + amount.ToString(amount == decimal.Truncate(amount) ? "N0" : "N2", CultureInfo.InvariantCulture);
}

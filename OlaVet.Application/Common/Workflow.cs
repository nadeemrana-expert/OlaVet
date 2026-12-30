using System.Globalization;

namespace OlaVet.Application.Common;

/// <summary>Small helpers shared by the appointment and order workflows.</summary>
internal static class Workflow
{
    public const int MaxNotesLength = 1000; // matches the notes columns

    /// <summary>A unique id for a wallet payment, e.g. "VET-3f2b…".</summary>
    public static string NewTransactionId(string prefix) => $"{prefix}-{Guid.NewGuid():N}";

    /// <summary>
    /// Adds a status note on a new line ("Rejected: the vet is away"). False when the result wouldn't fit the
    /// column; a blank note leaves the notes as they are.
    /// </summary>
    public static bool TryAppendNote(string? notes, string status, string? note, out string? result)
    {
        result = notes;
        if (string.IsNullOrWhiteSpace(note))
        {
            return true;
        }

        var line = $"{status}: {note.Trim()}";
        result = string.IsNullOrEmpty(notes) ? line : $"{notes}\n{line}";
        return result.Length <= MaxNotesLength;
    }

    /// <summary>"Rs 1,500", or "Rs 1,234.50" when there are paisa: as the app writes it, whatever the server's culture.</summary>
    public static string Money(decimal amount) =>
        "Rs " + amount.ToString(amount == decimal.Truncate(amount) ? "N0" : "N2", CultureInfo.InvariantCulture);
}

using System.Globalization;

namespace OlaVet.Application.Common;

/// <summary>Small helpers shared by the appointment and order workflows.</summary>
internal static class Workflow
{
    public const int MaxNotesLength = 1000; // matches the notes columns
    public const int MaxReferenceLength = 200; // matches wallet_transactions.reference

    /// <summary>A unique id for a wallet payment, e.g. "VET-3f2b…".</summary>
    public static string NewTransactionId(string prefix) => $"{prefix}-{Guid.NewGuid():N}";

    /// <summary>A wallet ledger reference, cut to fit its column.</summary>
    public static string Reference(string text) => text.Length <= MaxReferenceLength ? text : text[..MaxReferenceLength];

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

    /// <summary>"PKR 1,500.00" whatever the server's culture, since it's stored (ledger) and shown to users.</summary>
    public static string Money(decimal amount) => string.Create(CultureInfo.InvariantCulture, $"PKR {amount:N2}");

    /// <summary>A local date and time for ledger references, e.g. "12 Jan 2026 09:00".</summary>
    public static string When(DateTime local) => local.ToString("dd MMM yyyy HH:mm", CultureInfo.InvariantCulture);
}

using System.Globalization;

namespace OlaVet.Application.Common;

/// <summary>What the lines of a wallet say, as its owner reads them: "Vet visit: Bruno with Dr. Sana Malik, 12 Jan 2026".</summary>
public static class LedgerText
{
    private const int MaxLength = 200; // matches wallet_transactions.reference

    /// <param name="localTime">When the visit is, in the clinic's time zone.</param>
    public static string VetVisit(string pet, string vet, DateTime localTime, bool refunded = false) =>
        Line("Vet visit", string.Create(CultureInfo.InvariantCulture, $"{pet} with {vet}, {localTime:d MMM yyyy}"), refunded);

    public static string LabTests(string pet, string lab, bool refunded = false) => Line("Lab tests", $"{pet} at {lab}", refunded);

    public static string Medicine(string store, bool refunded = false) => Line("Medicine", store, refunded);

    /// <param name="how">E.g. "cash at the clinic"; may be left out.</param>
    public static string TopUp(string? how) => string.IsNullOrWhiteSpace(how) ? "Top-up" : Line("Top-up", how.Trim(), refunded: false);

    private static string Line(string what, string details, bool refunded)
    {
        var line = $"{what}{(refunded ? " refunded" : "")}: {details}";
        return line.Length <= MaxLength ? line : line[..MaxLength];
    }
}

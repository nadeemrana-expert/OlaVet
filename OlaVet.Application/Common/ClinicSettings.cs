namespace OlaVet.Application.Common;

/// <summary>
/// Settings for the place OlaVet operates in (bound from the "Clinic" section).
/// <para>
/// Opening hours and vet availability are wall-clock times ("09:00-17:00 local"), while instants are stored
/// in UTC. This time zone converts between the two.
/// </para>
/// </summary>
public sealed class ClinicSettings
{
    public const string SectionName = "Clinic";

    /// <summary>IANA time zone id, e.g. "Asia/Karachi" (UTC+5).</summary>
    public string TimeZone { get; set; } = "Asia/Karachi";

    public TimeZoneInfo TimeZoneInfo => TimeZoneInfo.FindSystemTimeZoneById(TimeZone);
}

using OlaVet.Domain.Entities;

namespace OlaVet.Application.Common;

/// <summary>
/// Conversions between the clinic's wall clock (vet hours, "today") and the UTC instants the database stores.
/// </summary>
public static class ClinicTime
{
    public readonly record struct Slot(DateTime StartUtc, DateTime EndUtc);

    /// <summary>The local date at an instant.</summary>
    public static DateOnly LocalDate(DateTimeOffset instant, TimeZoneInfo zone) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(instant, zone).DateTime);

    /// <summary>[start, end) in UTC of a local calendar day (or of several days).</summary>
    public static (DateTime FromUtc, DateTime ToUtc) DayRangeUtc(DateOnly localDate, TimeZoneInfo zone, int days = 1) =>
        (ToUtc(localDate.ToDateTime(TimeOnly.MinValue), zone), ToUtc(localDate.AddDays(days).ToDateTime(TimeOnly.MinValue), zone));

    /// <summary>When the clinic's current day began, in UTC.</summary>
    public static DateTime StartOfTodayUtc(TimeProvider clock, TimeZoneInfo zone) =>
        DayRangeUtc(LocalDate(clock.GetUtcNow(), zone), zone).FromUtc;

    /// <summary>
    /// Where "upcoming" begins and history ends, in UTC. Staff keep the whole of today in sight, to close each visit;
    /// for an owner a visit is behind them an hour after it began.
    /// </summary>
    public static DateTime UpcomingFromUtc(bool forOwner, TimeProvider clock, TimeZoneInfo zone) =>
        forOwner ? clock.GetUtcNow().UtcDateTime.AddHours(-1) : StartOfTodayUtc(clock, zone);

    /// <summary>
    /// The start of the first slot that is still to come and not booked, looking <paramref name="days"/> local days
    /// ahead (today included); null when there is none.
    /// </summary>
    public static DateTime? FirstFreeSlot(IReadOnlyCollection<VetAvailability> availability, IReadOnlySet<DateTime> bookedUtc,
        DateTimeOffset now, TimeZoneInfo zone, int days)
    {
        var today = LocalDate(now, zone);
        return Enumerable.Range(0, days)
            .SelectMany(d => VetSlots(availability, today.AddDays(d), zone))
            .Where(s => s.StartUtc > now.UtcDateTime && !bookedUtc.Contains(s.StartUtc))
            .Select(s => (DateTime?)s.StartUtc)
            .FirstOrDefault();
    }

    /// <summary>
    /// The slots a vet offers on a local date: each available window for that weekday, cut into
    /// <see cref="VetAvailability.SlotDurationMinutes"/> pieces that end inside the window.
    /// </summary>
    public static IReadOnlyList<Slot> VetSlots(IEnumerable<VetAvailability> availability, DateOnly localDate, TimeZoneInfo zone)
    {
        var slots = new List<Slot>();
        foreach (var window in availability.Where(a => a.IsAvailable && a.DayOfWeek == localDate.DayOfWeek && a.SlotDurationMinutes > 0))
        {
            var start = window.StartTime;
            while (true)
            {
                var end = start.AddMinutes(window.SlotDurationMinutes, out var wrappedDays);
                if (wrappedDays != 0 || end > window.EndTime)
                {
                    break;
                }

                var localStart = localDate.ToDateTime(start);
                var localEnd = localDate.ToDateTime(end);
                if (!zone.IsInvalidTime(localStart) && !zone.IsInvalidTime(localEnd)) // wall-clock times skipped by DST don't exist
                {
                    slots.Add(new Slot(TimeZoneInfo.ConvertTimeToUtc(localStart, zone), TimeZoneInfo.ConvertTimeToUtc(localEnd, zone)));
                }

                start = end;
            }
        }

        return slots.DistinctBy(s => s.StartUtc).OrderBy(s => s.StartUtc).ToList();
    }

    private static DateTime ToUtc(DateTime local, TimeZoneInfo zone)
    {
        // Midnight can fall in a DST gap in a few zones; the day then starts at the first valid time.
        while (zone.IsInvalidTime(local))
        {
            local = local.AddMinutes(30);
        }

        return TimeZoneInfo.ConvertTimeToUtc(local, zone);
    }
}

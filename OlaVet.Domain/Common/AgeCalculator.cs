namespace OlaVet.Domain.Common;

/// <summary>
/// Age is derived from a date of birth rather than stored, because a stored age is wrong a year later.
/// </summary>
public static class AgeCalculator
{
    public static int? YearsOld(DateOnly? dateOfBirth, DateOnly? today = null)
    {
        if (dateOfBirth is not { } dob)
        {
            return null;
        }

        var on = today ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var age = on.Year - dob.Year;
        if (dob > on.AddYears(-age))
        {
            age--; // birthday hasn't happened yet this year
        }

        return Math.Max(age, 0);
    }
}

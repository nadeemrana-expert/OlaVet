using FluentAssertions;
using OlaVet.Domain.Common;

namespace OlaVet.Tests.Domain;

public class AgeCalculatorTests
{
    private static readonly DateOnly Today = new(2026, 6, 15);

    [Fact]
    public void ReturnsNull_WhenDateOfBirthUnknown() =>
        AgeCalculator.YearsOld(null, Today).Should().BeNull();

    [Theory]
    [InlineData(2020, 6, 15, 6)] // birthday today
    [InlineData(2020, 6, 16, 5)] // birthday tomorrow
    [InlineData(2020, 6, 14, 6)] // birthday yesterday
    [InlineData(2026, 1, 1, 0)]  // born this year
    public void CountsWholeYears(int year, int month, int day, int expected) =>
        AgeCalculator.YearsOld(new DateOnly(year, month, day), Today).Should().Be(expected);

    [Fact]
    public void HandlesLeapDayBirthdays() =>
        AgeCalculator.YearsOld(new DateOnly(2024, 2, 29), new DateOnly(2025, 2, 28)).Should().Be(0);

    [Fact]
    public void NeverReturnsNegative_ForFutureDates() =>
        AgeCalculator.YearsOld(new DateOnly(2030, 1, 1), Today).Should().Be(0);
}

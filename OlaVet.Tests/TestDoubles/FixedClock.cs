namespace OlaVet.Tests.TestDoubles;

/// <summary>A <see cref="TimeProvider"/> stuck at one instant, for testing time-dependent rules.</summary>
public sealed class FixedClock(DateTimeOffset utcNow) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => utcNow;
}

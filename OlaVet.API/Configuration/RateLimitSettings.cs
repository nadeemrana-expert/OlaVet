namespace OlaVet.API.Configuration;

/// <summary>
/// Rate-limit sizes (bound from the "RateLimiting" section), so they can be tuned per environment without a
/// code change, e.g. <c>RateLimiting__AuthPermitLimit=20</c>.
/// </summary>
public sealed class RateLimitSettings
{
    public const string SectionName = "RateLimiting";

    /// <summary>Requests per minute per client, across the whole API.</summary>
    public int GlobalPermitLimit { get; set; } = 300;

    /// <summary>Login/registration attempts per IP address in <see cref="AuthWindowMinutes"/>.</summary>
    public int AuthPermitLimit { get; set; } = 10;

    public int AuthWindowMinutes { get; set; } = 5;

    /// <summary>File uploads per client in 10 minutes.</summary>
    public int FileUploadPermitLimit { get; set; } = 20;
}

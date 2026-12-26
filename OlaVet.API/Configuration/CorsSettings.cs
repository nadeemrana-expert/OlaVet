namespace OlaVet.API.Configuration;

/// <summary>
/// Browser origins allowed to call the API (bound from the "CorsSettings" section).
/// Development: appsettings.Development.json. Production: environment variables, e.g.
/// <c>CorsSettings__AllowedOrigins__0=https://olavet.vercel.app</c>.
/// </summary>
public sealed class CorsSettings
{
    public const string SectionName = "CorsSettings";
    public const string PolicyName = "Frontend";

    public string[] AllowedOrigins { get; set; } = [];
}

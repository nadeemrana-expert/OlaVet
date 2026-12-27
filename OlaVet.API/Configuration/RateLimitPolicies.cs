namespace OlaVet.API.Configuration;

/// <summary>Names of the rate-limiting policies, for use with <c>[EnableRateLimiting]</c>.</summary>
public static class RateLimitPolicies
{
    /// <summary>Login and registration: strict, per client IP.</summary>
    public const string Auth = "AuthRateLimit";

    /// <summary>File uploads: per user (or IP when anonymous).</summary>
    public const string FileUpload = "FileUploadRateLimit";
}

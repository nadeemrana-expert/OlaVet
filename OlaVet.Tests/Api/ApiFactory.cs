using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace OlaVet.Tests.Api;

/// <summary>
/// Runs the real API in memory (same Program.cs, middleware and DI) for integration tests.
/// <para>
/// The "Testing" environment has no appsettings.Testing.json and doesn't load user-secrets, so tests never
/// see a developer's real database or keys. These tests only exercise the HTTP pipeline; nothing here opens a
/// database connection.
/// </para>
/// </summary>
public sealed class ApiFactory : WebApplicationFactory<Program>
{
    public const string AllowedOrigin = "https://frontend.test";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        // UseSetting values are visible while Program.cs runs, so code that reads configuration eagerly sees them.
        builder.UseSetting("ConnectionStrings:DefaultConnection", "Host=localhost;Database=olavet_tests_unused");
        builder.UseSetting("JwtSettings:SecretKey", "integration-tests-signing-key-not-a-real-secret-0123456789");
        builder.UseSetting("CorsSettings:AllowedOrigins:0", AllowedOrigin);
    }
}

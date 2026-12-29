using System.Runtime.InteropServices;
using Testcontainers.PostgreSql;

namespace OlaVet.Tests.Integration;

/// <summary>
/// Finds a PostgreSQL server for the integration tests, once per test run:
/// <list type="number">
///   <item><c>OLAVET_TEST_POSTGRES</c>: a connection string to a server you run yourself (each fixture creates
///   and drops its own database there, so it must be a throwaway server, never a real database);</item>
///   <item>otherwise a disposable container (Testcontainers), when Docker is reachable, as in CI.</item>
/// </list>
/// With neither, the tests are skipped, unless <c>OLAVET_REQUIRE_POSTGRES_TESTS=true</c> (CI sets it), in which
/// case they run and fail, so they can never be skipped silently where they matter.
/// </summary>
public static class PostgresServer
{
    public const string ConnectionVariable = "OLAVET_TEST_POSTGRES";
    public const string RequiredVariable = "OLAVET_REQUIRE_POSTGRES_TESTS";

    /// <summary>The image matches the major version Neon runs.</summary>
    private const string Image = "postgres:17-alpine";

    private static readonly Lazy<Task<string>> Server = new(StartAsync);

    /// <summary>Why the tests can't run here, or null when they can.</summary>
    public static string? Unavailable { get; } = FindReason();

    /// <summary>A connection string to the server's maintenance database (postgres).</summary>
    public static Task<string> ConnectionStringAsync() => Server.Value;

    private static async Task<string> StartAsync()
    {
        var configured = Environment.GetEnvironmentVariable(ConnectionVariable);
        if (!string.IsNullOrWhiteSpace(configured))
        {
            return configured;
        }

        // Testcontainers' reaper container removes this one when the test process exits.
        var container = new PostgreSqlBuilder(Image).Build();
        await container.StartAsync();
        return container.GetConnectionString();
    }

    private static string? FindReason()
    {
        if (!string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(ConnectionVariable))
            || DockerIsReachable()
            || string.Equals(Environment.GetEnvironmentVariable(RequiredVariable), "true", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        return $"No PostgreSQL for integration tests: start Docker, or set {ConnectionVariable} to a throwaway " +
               "server's connection string (see docs/testing.md).";
    }

    private static bool DockerIsReachable()
    {
        if (!string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("DOCKER_HOST")))
        {
            return true;
        }

        if (!RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
        {
            return File.Exists("/var/run/docker.sock");
        }

        try
        {
            return Directory.GetFiles(@"\\.\pipe\").Any(p => p.EndsWith("docker_engine", StringComparison.OrdinalIgnoreCase));
        }
        catch (IOException)
        {
            return false;
        }
    }
}

/// <summary>A test that needs PostgreSQL: skipped, with the reason, when no server is available.</summary>
public sealed class PostgresFactAttribute : FactAttribute
{
    public PostgresFactAttribute()
    {
        if (PostgresServer.Unavailable is { } reason)
        {
            Skip = reason;
        }
    }
}

/// <summary>A theory that needs PostgreSQL; see <see cref="PostgresFactAttribute"/>.</summary>
public sealed class PostgresTheoryAttribute : TheoryAttribute
{
    public PostgresTheoryAttribute() => Skip = new PostgresFactAttribute().Skip;
}

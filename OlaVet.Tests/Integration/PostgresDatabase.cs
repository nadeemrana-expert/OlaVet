extern alias seeder;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Npgsql;
using OlaVet.Application.Common;
using OlaVet.Infrastructure;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Security;
using seeder::OlaVet.DataSeeder;

namespace OlaVet.Tests.Integration;

/// <summary>
/// A fresh database on the integration-test server, built by the real migrations (not EnsureCreated), so the
/// tests also prove the migrations apply to an empty database. Dropped when the fixture is disposed.
/// </summary>
public class PostgresDatabase : IAsyncLifetime
{
    public const string AdminEmail = "admin@integration.test";
    public const string Password = "Int3gration!Passw0rd";

    private ServiceProvider? _services;

    public string ConnectionString { get; private set; } = string.Empty;

    /// <summary>Whether to fill the database with the demo seeder's data (admin, owners, vets, bookings, ...).</summary>
    protected virtual bool SeedDemoData => false;

    public async Task InitializeAsync()
    {
        if (PostgresServer.Unavailable is not null)
        {
            return; // every test in the collection is skipped
        }

        var server = new NpgsqlConnectionStringBuilder(await PostgresServer.ConnectionStringAsync());
        var name = $"olavet_it_{Guid.NewGuid():N}";
        await using (var connection = new NpgsqlConnection(server.ConnectionString))
        {
            await connection.OpenAsync();
            await using var create = new NpgsqlCommand($"CREATE DATABASE \"{name}\"", connection);
            await create.ExecuteNonQueryAsync();
        }

        ConnectionString = new NpgsqlConnectionStringBuilder(server.ConnectionString) { Database = name }.ConnectionString;

        // The same DbContext registration as the API, so the provider options (retries, split queries, naming)
        // are the ones production uses.
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["ConnectionStrings:DefaultConnection"] = ConnectionString })
            .Build();
        _services = new ServiceCollection().AddOlaVetDbContext(configuration, isDevelopment: false).BuildServiceProvider();

        await using var db = CreateContext();
        await db.Database.MigrateAsync();

        if (SeedDemoData)
        {
            var options = Options.Create(new SeedOptions
            {
                AdminEmail = AdminEmail,
                AdminPassword = Password,
                DemoUserPassword = Password,
                // Small, so the run stays quick; enough rows for every query to have something to chew on.
                Owners = 8,
                Vets = 4,
                Labs = 2,
                Stores = 2,
            });
            var hasher = new PasswordHasher();
            await new AdminSeeder(db, hasher, options, NullLogger<AdminSeeder>.Instance).RunAsync();
            await new DemoDataSeeder(db, hasher, options, Options.Create(new ClinicSettings()), NullLogger<DemoDataSeeder>.Instance).RunAsync();
        }
    }

    public OlaVetDbContext CreateContext() =>
        (_services ?? throw new InvalidOperationException("The database was not created.")).CreateScope()
            .ServiceProvider.GetRequiredService<OlaVetDbContext>();

    public async Task DisposeAsync()
    {
        if (_services is not null)
        {
            await _services.DisposeAsync();
        }

        if (string.IsNullOrEmpty(ConnectionString))
        {
            return;
        }

        var builder = new NpgsqlConnectionStringBuilder(ConnectionString);
        var name = builder.Database;
        builder.Database = "postgres";
        NpgsqlConnection.ClearAllPools();
        await using var connection = new NpgsqlConnection(builder.ConnectionString);
        await connection.OpenAsync();
        await using var drop = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{name}\" WITH (FORCE)", connection);
        await drop.ExecuteNonQueryAsync();
    }
}

/// <summary>A migrated database filled with the demo data, shared by the tests in <see cref="SeededPostgres"/>.</summary>
public sealed class SeededPostgresDatabase : PostgresDatabase
{
    protected override bool SeedDemoData => true;
}

[CollectionDefinition(Name)]
public sealed class SeededPostgres : ICollectionFixture<SeededPostgresDatabase>
{
    public const string Name = "Seeded PostgreSQL";
}

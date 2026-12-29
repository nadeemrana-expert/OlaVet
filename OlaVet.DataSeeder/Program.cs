// =============================================
// File: OlaVet.DataSeeder/Program.cs
// Command-line tool that creates the first admin account and (optionally) demo data.
//
//   dotnet run --project OlaVet.DataSeeder -- admin     create the admin user from Seed:AdminEmail/AdminPassword
//   dotnet run --project OlaVet.DataSeeder -- demo      fill an empty database with realistic demo data
//   dotnet run --project OlaVet.DataSeeder -- all       both
//
// Reference data (roles, permissions, medicine types) is NOT created here: it ships with the EF Core
// migrations. Run `dotnet ef database update` first.
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using OlaVet.Application.Common;
using OlaVet.Application.Services.Interfaces;
using OlaVet.DataSeeder;
using OlaVet.Infrastructure;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Security;

var command = args.FirstOrDefault()?.ToLowerInvariant();
if (command is not ("admin" or "demo" or "all"))
{
    Console.Error.WriteLine("Usage: dotnet run --project OlaVet.DataSeeder -- <admin|demo|all>");
    return 2;
}

var builder = Host.CreateApplicationBuilder(args.Skip(1).ToArray());

// Share the API's user-secrets (same UserSecretsId in the .csproj), so the connection string and seed
// passwords are configured once. The generic host only adds user-secrets in Development by default.
builder.Configuration.AddUserSecrets<Program>(optional: true);
// Environment variables last, so they win, as in the API. Otherwise a connection string set for one run would be
// ignored in favour of the saved one, and the seeder would write to a database you didn't mean.
builder.Configuration.AddEnvironmentVariables();

builder.Services.AddOlaVetDbContext(builder.Configuration, isDevelopment: false);
builder.Services.AddSingleton<IPasswordHasher, PasswordHasher>();
builder.Services.AddOptions<SeedOptions>().Bind(builder.Configuration.GetSection(SeedOptions.SectionName));
builder.Services.AddOptions<ClinicSettings>().Bind(builder.Configuration.GetSection(ClinicSettings.SectionName));
builder.Services.AddTransient<AdminSeeder>();
builder.Services.AddTransient<DemoDataSeeder>();

// Keep EF's SQL logging quiet; the seeders log their own progress.
builder.Logging.AddFilter("Microsoft.EntityFrameworkCore", LogLevel.Warning);

using var host = builder.Build();
using var scope = host.Services.CreateScope();
var services = scope.ServiceProvider;
var logger = services.GetRequiredService<ILogger<Program>>();
var db = services.GetRequiredService<OlaVetDbContext>();

var connection = db.Database.GetDbConnection();
logger.LogInformation("Seeding database {Database} on {Server}", connection.Database, connection.DataSource);

var pending = (await db.Database.GetPendingMigrationsAsync()).ToList();
if (pending.Count > 0)
{
    logger.LogError("The database has {Count} pending migration(s): {Migrations}. Run `dotnet ef database update " +
                    "--project OlaVet.Infrastructure --startup-project OlaVet.API` first.",
        pending.Count, string.Join(", ", pending));
    return 1;
}

try
{
    if (command is "admin" or "all")
    {
        await services.GetRequiredService<AdminSeeder>().RunAsync();
    }

    if (command is "demo" or "all")
    {
        await services.GetRequiredService<DemoDataSeeder>().RunAsync();
    }
}
catch (SeedConfigurationException ex)
{
    logger.LogError("{Message}", ex.Message);
    return 1;
}

return 0;

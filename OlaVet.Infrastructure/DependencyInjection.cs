// =============================================
// File: OlaVet.Infrastructure/DependencyInjection.cs
// Extension method to register Infrastructure layer services
// =============================================

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OlaVet.Application.Queries;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Queries;
using OlaVet.Infrastructure.Repositories;
using OlaVet.Infrastructure.Security;

namespace OlaVet.Infrastructure;

/// <summary>
/// Extension methods for registering Infrastructure layer services
/// </summary>
public static class DependencyInjection
{
    /// <summary>
    /// Register <see cref="OlaVetDbContext"/> for PostgreSQL. Shared by the API and the DataSeeder so both
    /// talk to the database the same way.
    /// </summary>
    public static IServiceCollection AddOlaVetDbContext(
        this IServiceCollection services, IConfiguration configuration, bool isDevelopment)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "ConnectionStrings:DefaultConnection is not configured. Set it with " +
                "`dotnet user-secrets set \"ConnectionStrings:DefaultConnection\" \"<value>\" --project OlaVet.API` " +
                "or the ConnectionStrings__DefaultConnection environment variable.");
        }

        services.AddDbContext<OlaVetDbContext>(options =>
        {
            options.UseNpgsql(connectionString, npgsql =>
                {
                    // Retry on transient failures (network blips, a Neon compute waking from scale-to-zero, ...)
                    npgsql.EnableRetryOnFailure(
                        maxRetryCount: 5,
                        maxRetryDelay: TimeSpan.FromSeconds(30),
                        errorCodesToAdd: null);
                    npgsql.CommandTimeout(60);

                    // Avoid cartesian explosion when loading several collections with Include()
                    npgsql.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery);
                })
                // PostgreSQL folds unquoted identifiers to lower case, so the convention is snake_case
                // (pet_owners.contact_number), not PascalCase.
                .UseSnakeCaseNamingConvention();

            if (isDevelopment)
            {
                options.EnableSensitiveDataLogging(); // show parameter values in logs
                options.EnableDetailedErrors();
            }
        });

        return services;
    }

    /// <summary>
    /// Add all Infrastructure layer services to the DI container
    /// </summary>
    public static IServiceCollection AddInfrastructureServices(this IServiceCollection services)
    {
        // Unit of Work
        services.AddScoped<IUnitOfWork, UnitOfWork>();

        // Individual repositories (if needed outside UoW)
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IRoleRepository, RoleRepository>();

        // Read-only queries
        services.AddScoped<IDashboardQueries, DashboardQueries>();

        // Security services
        services.AddSingleton<IPasswordHasher, PasswordHasher>();
        services.AddSingleton<ITokenService, TokenService>();

        return services;
    }
}

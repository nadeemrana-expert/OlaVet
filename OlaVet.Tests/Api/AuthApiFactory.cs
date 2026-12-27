using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using OlaVet.Infrastructure.Data;

namespace OlaVet.Tests.Api;

/// <summary>
/// The real API with its database swapped for EF Core's in-memory provider, for end-to-end tests of flows that
/// need data (registration, login, refresh). Reference data (roles, permissions) comes from the same HasData seed
/// as the migrations.
/// </summary>
public sealed class AuthApiFactory : ApiFactory
{
    private readonly string _databaseName = $"olavet-auth-tests-{Guid.NewGuid()}";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);

        // These tests sign in many times from one "IP"; keep the production limit out of the way.
        builder.UseSetting("RateLimiting:AuthPermitLimit", "1000");

        // No grace period, so presenting a rotated token is always treated as theft (the grace path is
        // covered in AuthServiceTests).
        builder.UseSetting("JwtSettings:RefreshTokenReuseGraceSeconds", "0");

        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<DbContextOptions<OlaVetDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<OlaVetDbContext>>();
            services.AddDbContext<OlaVetDbContext>(options => options.UseInMemoryDatabase(_databaseName));
        });
    }

    /// <summary>Creates the in-memory database (including seeded roles) before the first request.</summary>
    public AuthApiFactory EnsureDatabase()
    {
        using var scope = Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<OlaVetDbContext>().Database.EnsureCreated();
        return this;
    }
}

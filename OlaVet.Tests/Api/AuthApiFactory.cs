using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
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

    /// <summary>Registers a new pet owner and returns a client carrying their access token, plus their owner id.</summary>
    public async Task<(HttpClient Client, int PetOwnerId)> SignUpOwnerAsync()
    {
        var client = CreateClient(new() { BaseAddress = new Uri("https://localhost"), HandleCookies = false });
        const string password = "Str0ng!Passw0rd";
        var auth = await (await client.PostAsJsonAsync("/api/auth/register", new
        {
            email = $"owner-{Guid.NewGuid():N}@example.test", password, confirmPassword = password,
            firstName = "Pat", lastName = "Owner", gdprConsent = true,
        })).Content.ReadFromJsonAsync<JsonElement>();

        var accessToken = auth.GetProperty("accessToken").GetString()!;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        // The owner id is a claim in the token (not something the client chooses).
        var token = new Microsoft.IdentityModel.JsonWebTokens.JsonWebToken(accessToken);
        return (client, int.Parse(token.GetClaim("petOwnerId").Value));
    }

    /// <summary>Runs <paramref name="seed"/> against the test database and saves.</summary>
    public void Seed(Action<OlaVetDbContext> seed)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OlaVetDbContext>();
        seed(db);
        db.SaveChanges();
    }
}

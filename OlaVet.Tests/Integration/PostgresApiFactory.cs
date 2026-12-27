using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using OlaVet.Tests.Api;

namespace OlaVet.Tests.Integration;

/// <summary>The real API (same Program.cs, middleware and DI) on a real PostgreSQL database.</summary>
public sealed class PostgresApiFactory(PostgresDatabase database) : ApiFactory
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.UseSetting("ConnectionStrings:DefaultConnection", database.ConnectionString);
        // The tests sign in many times from one "IP".
        builder.UseSetting("RateLimiting:AuthPermitLimit", "10000");
        builder.UseSetting("RateLimiting:GlobalPermitLimit", "100000");
    }

    /// <summary>A client signed in as the given (seeded) account.</summary>
    public async Task<SignedInClient> SignInAsync(string email, string password = PostgresDatabase.Password)
    {
        var client = CreateClient(new() { BaseAddress = new Uri("https://localhost"), HandleCookies = false });
        var response = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        response.EnsureSuccessStatusCode();
        var session = await response.Content.ReadFromJsonAsync<JsonElement>();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", session.GetProperty("accessToken").GetString());
        return new SignedInClient(client, session);
    }
}

public sealed record SignedInClient(HttpClient Http, JsonElement Session)
{
    public int? Id(string property) =>
        Session.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.Number ? value.GetInt32() : null;
}

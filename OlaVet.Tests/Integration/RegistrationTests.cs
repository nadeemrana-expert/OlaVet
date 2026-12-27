using System.Net;
using System.Net.Http.Json;
using FluentAssertions;

namespace OlaVet.Tests.Integration;

/// <summary>Sign-up against PostgreSQL's real unique indexes (the in-memory provider enforces none).</summary>
[Collection(SeededPostgres.Name)]
public sealed class RegistrationTests(SeededPostgresDatabase database) : IAsyncLifetime
{
    private PostgresApiFactory _api = null!;

    public Task InitializeAsync()
    {
        _api = new PostgresApiFactory(database);
        return Task.CompletedTask;
    }

    public async Task DisposeAsync() => await _api.DisposeAsync();

    private Task<HttpResponseMessage> RegisterAsync(string email, string? phoneNumber = null) =>
        _api.CreateClient().PostAsJsonAsync("/api/auth/register", new
        {
            email, phoneNumber,
            password = PostgresDatabase.Password, confirmPassword = PostgresDatabase.Password,
            firstName = "New", lastName = "Owner", gdprConsent = true,
        });

    [PostgresFact]
    public async Task ManyOwners_CanSignUpWithoutAPhoneNumber()
    {
        // The phone number used to be unique, so the second owner without one got 409 and no account.
        for (var i = 0; i < 3; i++)
        {
            (await RegisterAsync($"no-phone-{Guid.NewGuid():N}@integration.test")).StatusCode.Should().Be(HttpStatusCode.OK);
        }
    }

    [PostgresFact]
    public async Task AHousehold_MayShareOnePhone()
    {
        const string phone = "0300-1234567";
        (await RegisterAsync($"parent-{Guid.NewGuid():N}@integration.test", phone)).StatusCode.Should().Be(HttpStatusCode.OK);
        (await RegisterAsync($"child-{Guid.NewGuid():N}@integration.test", phone)).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [PostgresFact]
    public async Task AnEmail_CanHaveOnlyOneAccount()
    {
        var email = $"twice-{Guid.NewGuid():N}@integration.test";
        (await RegisterAsync(email)).StatusCode.Should().Be(HttpStatusCode.OK);

        var again = await RegisterAsync(email);

        ((int)again.StatusCode).Should().BeInRange(400, 499, "a duplicate email is the caller's mistake, not a server error");
    }
}

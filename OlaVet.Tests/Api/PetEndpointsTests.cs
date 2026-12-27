using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;

namespace OlaVet.Tests.Api;

/// <summary>Pets over HTTP: controller, permission attributes, ICurrentUser and the service wired together.</summary>
public class PetEndpointsTests : IClassFixture<AuthApiFactory>
{
    private readonly AuthApiFactory _factory;

    public PetEndpointsTests(AuthApiFactory factory) => _factory = factory.EnsureDatabase();

    [Fact]
    public async Task AnOwner_CanRegisterAndListTheirPets_ButNotForSomeoneElse()
    {
        var (client, ownerId) = await SignUp();

        var created = await client.PostAsJsonAsync("/api/pets",
            new { petOwnerId = ownerId, name = "Rex", species = "Dog", petWeight = 12.5, gender = "Male", dateOfBirth = "2022-03-01" });
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        var pet = await created.Content.ReadFromJsonAsync<JsonElement>();
        pet.GetProperty("petWeight").GetDecimal().Should().Be(12.5m, "petWeight is no longer dropped");
        pet.GetProperty("age").GetInt32().Should().BeGreaterThan(0);

        var forSomeoneElse = await client.PostAsJsonAsync("/api/pets", new { petOwnerId = ownerId + 1000, name = "X", species = "Cat" });
        forSomeoneElse.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        forSomeoneElse.Content.Headers.ContentType?.MediaType.Should().Be("application/problem+json");

        var list = await client.GetFromJsonAsync<JsonElement>("/api/pets");
        list.GetProperty("totalCount").GetInt32().Should().Be(1, "owners get the paged shape, with only their pets");
        list.GetProperty("items")[0].GetProperty("name").GetString().Should().Be("Rex");
    }

    [Fact]
    public async Task AnOwner_CannotSeeAnotherOwnersPet()
    {
        var (alice, aliceId) = await SignUp();
        var (bob, _) = await SignUp();
        var pet = await (await alice.PostAsJsonAsync("/api/pets", new { petOwnerId = aliceId, name = "Kitty", species = "Cat" }))
            .Content.ReadFromJsonAsync<JsonElement>();

        var response = await bob.GetAsync($"/api/pets/{pet.GetProperty("petId").GetInt32()}");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task AnOwner_CannotTopUpTheirOwnWallet()
    {
        var (client, ownerId) = await SignUp();

        var response = await client.PostAsJsonAsync($"/api/petowners/{ownerId}/add-funds", new { amount = 1000000 });

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    /// <summary>Registers a new pet owner and returns a client carrying their access token, plus their owner id.</summary>
    private async Task<(HttpClient Client, int PetOwnerId)> SignUp()
    {
        var client = _factory.CreateClient(new() { BaseAddress = new Uri("https://localhost"), HandleCookies = false });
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
}

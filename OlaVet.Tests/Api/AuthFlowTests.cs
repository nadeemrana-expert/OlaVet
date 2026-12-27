using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.Net.Http.Headers;
using OlaVet.API.Controllers;

namespace OlaVet.Tests.Api;

/// <summary>
/// The browser's view of authentication, end to end through the real middleware and JwtBearer: what's in the
/// body, what's in the cookie, and how sessions rotate and end.
/// </summary>
public class AuthFlowTests : IClassFixture<AuthApiFactory>
{
    private const string Password = "Str0ng!Passw0rd";
    private readonly AuthApiFactory _factory;

    public AuthFlowTests(AuthApiFactory factory) => _factory = factory.EnsureDatabase();

    // HTTPS base address: the refresh cookie is Secure whenever the original request was HTTPS.
    // No cookie jar: each test sends exactly the cookie it means to (e.g. replaying an old token).
    private HttpClient Client() => _factory.CreateClient(new()
    {
        BaseAddress = new Uri("https://localhost"),
        HandleCookies = false,
    });

    [Fact]
    public async Task Register_ReturnsAccessToken_AndSetsAHardenedRefreshCookie_ButNoRefreshTokenInTheBody()
    {
        var response = await Register(Client(), NewEmail());

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("accessToken").GetString().Should().NotBeNullOrEmpty();
        body.TryGetProperty("refreshToken", out _).Should().BeFalse("the refresh token must never be readable by scripts");

        var cookie = RefreshCookie(response);
        cookie.HttpOnly.Should().BeTrue();
        cookie.Secure.Should().BeTrue();
        cookie.SameSite.Should().Be(Microsoft.Net.Http.Headers.SameSiteMode.Strict);
        cookie.Path.ToString().Should().Be("/api/auth");
        cookie.Expires.Should().BeAfter(DateTimeOffset.UtcNow.AddDays(6));
    }

    [Fact]
    public async Task Register_AlwaysCreatesAPetOwner_EvenIfTheClientAsksForAnotherRole()
    {
        var client = Client();
        var response = await client.PostAsJsonAsync("/api/auth/register", RegisterBody(NewEmail(), role: "Vet"));
        var token = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString();

        var me = await Me(client, token!);

        me.GetProperty("roles").EnumerateArray().Select(r => r.GetString()).Should().Equal("PetOwner");
    }

    [Fact]
    public async Task AccessToken_IsAcceptedByTheApi_AndCarriesRolesAndPermissions()
    {
        var client = Client();
        var token = await AccessToken(await Register(client, NewEmail()));

        var me = await Me(client, token);

        me.GetProperty("roles").EnumerateArray().Select(r => r.GetString()).Should().Contain("PetOwner");
        me.GetProperty("permissions").EnumerateArray().Select(p => p.GetString()).Should().Contain("pets.create");
    }

    [Fact]
    public async Task Refresh_RotatesTheCookie_AndReturnsANewAccessToken()
    {
        var client = Client();
        var first = RefreshCookie(await Register(client, NewEmail())).Value.ToString();

        var refreshed = await Refresh(client, first);

        refreshed.StatusCode.Should().Be(HttpStatusCode.OK);
        (await AccessToken(refreshed)).Should().NotBeNullOrEmpty();
        RefreshCookie(refreshed).Value.ToString().Should().NotBe(first);
    }

    [Fact]
    public async Task ReusingARotatedRefreshToken_RevokesEverySession()
    {
        var client = Client();
        var stolen = RefreshCookie(await Register(client, NewEmail())).Value.ToString();
        var current = RefreshCookie(await Refresh(client, stolen)).Value.ToString();

        // An attacker replays the old token...
        (await Refresh(client, stolen)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        // ...which also ends the legitimate session that rotated it.
        (await Refresh(client, current)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Logout_RevokesTheSession_AndClearsTheCookie_WithoutNeedingAnAccessToken()
    {
        var client = Client();
        var cookie = RefreshCookie(await Register(client, NewEmail())).Value.ToString();

        var logout = new HttpRequestMessage(HttpMethod.Post, "/api/auth/logout");
        logout.Headers.Add(HeaderNames.Cookie, $"{AuthController.RefreshCookieName}={cookie}");
        var response = await client.SendAsync(logout);

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        RefreshCookie(response).Expires.Should().BeBefore(DateTimeOffset.UtcNow, "the cookie is deleted");
        (await Refresh(client, cookie)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Refresh_WithoutACookie_Returns401ProblemDetails()
    {
        var response = await Client().PostAsync("/api/auth/refresh-token", content: null);

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        response.Content.Headers.ContentType?.MediaType.Should().Be("application/problem+json");
    }

    [Fact]
    public async Task Login_WithAWrongPassword_Returns401_AndLocksTheAccountAfterFiveFailures()
    {
        var client = Client();
        var email = NewEmail();
        await Register(client, email);

        for (var i = 0; i < 5; i++)
        {
            (await Login(client, email, "Wr0ng!Password")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        }

        var locked = await Login(client, email, Password); // even the right password is refused while locked
        locked.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await locked.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("detail").GetString().Should().Contain("locked");
    }

    [Fact]
    public async Task ChangingThePassword_SignsOutOtherSessions()
    {
        var client = Client();
        var email = NewEmail();
        var registered = await Register(client, email);
        var token = await AccessToken(registered);
        var otherDevice = RefreshCookie(await Login(client, email, Password)).Value.ToString();

        var change = new HttpRequestMessage(HttpMethod.Post, "/api/auth/change-password")
        {
            Content = JsonContent.Create(new { currentPassword = Password, newPassword = "N3w!Passw0rd", confirmNewPassword = "N3w!Passw0rd" }),
        };
        change.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        (await client.SendAsync(change)).StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await Refresh(client, otherDevice)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await Login(client, email, "N3w!Passw0rd")).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Register_EnforcesThePasswordPolicy()
    {
        var response = await Client().PostAsJsonAsync("/api/auth/register",
            RegisterBody(NewEmail()) with { password = "weak", confirmPassword = "weak" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("errors").TryGetProperty("Password", out _).Should().BeTrue();
    }

    // ------------------------------------------------------------------ helpers

    private static string NewEmail() => $"user-{Guid.NewGuid():N}@example.test";

    private sealed record RegisterRequest(string email, string password, string confirmPassword, string firstName,
        string lastName, string? phoneNumber, bool gdprConsent, string? role);

    private static RegisterRequest RegisterBody(string email, string? role = null) =>
        new(email, Password, Password, "Zoë", "Khan", "+92 300 1234567", true, role);

    private static Task<HttpResponseMessage> Register(HttpClient client, string email) =>
        client.PostAsJsonAsync("/api/auth/register", RegisterBody(email));

    private static Task<HttpResponseMessage> Login(HttpClient client, string email, string password) =>
        client.PostAsJsonAsync("/api/auth/login", new { email, password });

    private static Task<HttpResponseMessage> Refresh(HttpClient client, string refreshToken)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh-token");
        request.Headers.Add(HeaderNames.Cookie, $"{AuthController.RefreshCookieName}={refreshToken}");
        return client.SendAsync(request);
    }

    private static async Task<JsonElement> Me(HttpClient client, string accessToken)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        var response = await client.SendAsync(request);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<string> AccessToken(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString()!;

    private static SetCookieHeaderValue RefreshCookie(HttpResponseMessage response)
    {
        response.Headers.TryGetValues(HeaderNames.SetCookie, out var values).Should().BeTrue("a Set-Cookie header is expected");
        return SetCookieHeaderValue.ParseList(values!.ToList())
            .Single(c => c.Name == AuthController.RefreshCookieName);
    }
}

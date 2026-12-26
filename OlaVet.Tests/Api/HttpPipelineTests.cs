using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;

namespace OlaVet.Tests.Api;

/// <summary>Cross-cutting HTTP behaviour: health checks, error format, security headers, CORS, validation, rate limits.</summary>
public class HttpPipelineTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string ProblemJson = "application/problem+json";

    [Fact]
    public async Task Liveness_IsHealthy_WithoutTouchingTheDatabase()
    {
        var response = await factory.CreateClient().GetAsync("/health/live");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        (await response.Content.ReadAsStringAsync()).Should().Be("Healthy");
    }

    [Fact]
    public async Task UnknownRoute_ReturnsProblemDetails_WithTraceId()
    {
        var response = await factory.CreateClient().GetAsync("/api/does-not-exist");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        response.Content.Headers.ContentType?.MediaType.Should().Be(ProblemJson);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("status").GetInt32().Should().Be(404);
        problem.TryGetProperty("traceId", out _).Should().BeTrue();
    }

    [Fact]
    public async Task ProtectedEndpoint_WithoutToken_Returns401ProblemDetails()
    {
        var response = await factory.CreateClient().GetAsync("/api/pets");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        response.Content.Headers.ContentType?.MediaType.Should().Be(ProblemJson);
    }

    [Fact]
    public async Task Responses_CarrySecurityHeaders_AndNoServerHeader()
    {
        var response = await factory.CreateClient().GetAsync("/health/live");

        response.Headers.GetValues("X-Content-Type-Options").Should().Equal("nosniff");
        response.Headers.GetValues("X-Frame-Options").Should().Equal("DENY");
        response.Headers.GetValues("Content-Security-Policy").Single().Should().Contain("default-src 'none'");
        response.Headers.Contains("X-XSS-Protection").Should().BeFalse("the header is deprecated");
        response.Headers.Contains("Server").Should().BeFalse();
    }

    [Theory]
    [InlineData(ApiFactory.AllowedOrigin, true)]
    [InlineData("https://evil.test", false)]
    public async Task CorsPreflight_AllowsOnlyConfiguredOrigins(string origin, bool allowed)
    {
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/auth/login");
        request.Headers.Add("Origin", origin);
        request.Headers.Add("Access-Control-Request-Method", "POST");
        request.Headers.Add("Access-Control-Request-Headers", "content-type");

        var response = await factory.CreateClient().SendAsync(request);

        if (allowed)
        {
            response.Headers.GetValues("Access-Control-Allow-Origin").Should().Equal(origin);
            response.Headers.GetValues("Access-Control-Allow-Credentials").Should().Equal("true");
        }
        else
        {
            response.Headers.Contains("Access-Control-Allow-Origin").Should().BeFalse();
        }
    }

    [Fact]
    public async Task InvalidRequestBody_IsRejectedByFluentValidation_BeforeTheController()
    {
        var response = await factory.CreateClient()
            .PostAsJsonAsync("/api/auth/login", new { email = "not-an-email", password = "" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        response.Content.Headers.ContentType?.MediaType.Should().Be(ProblemJson);
        var errors = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("errors");
        errors.GetProperty("Email").EnumerateArray().Select(e => e.GetString()).Should().Contain("Invalid email format");
        errors.GetProperty("Password").EnumerateArray().Select(e => e.GetString()).Should().Contain("Password is required");
    }

    [Fact]
    public async Task AuthEndpoints_AreRateLimitedPerClient()
    {
        // A fresh app instance, so other tests' requests don't count towards this limit.
        await using var isolated = new ApiFactory();
        var client = isolated.CreateClient();
        var invalidLogin = new { email = "x", password = "" }; // rejected by validation, never reaches the database

        for (var i = 0; i < 10; i++)
        {
            (await client.PostAsJsonAsync("/api/auth/login", invalidLogin)).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        }

        var limited = await client.PostAsJsonAsync("/api/auth/login", invalidLogin);

        limited.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        limited.Content.Headers.ContentType?.MediaType.Should().Be(ProblemJson);
        limited.Headers.Contains("Retry-After").Should().BeTrue();
    }
}

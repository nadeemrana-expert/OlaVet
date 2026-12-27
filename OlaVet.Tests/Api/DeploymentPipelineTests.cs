using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace OlaVet.Tests.Api;

/// <summary>What the deployment relies on: the version endpoint, and client IPs seen through two proxies.</summary>
public class DeploymentPipelineTests(AuthApiFactory factory) : IClassFixture<AuthApiFactory>
{
    [Fact]
    public async Task Version_SaysWhichCommitIsRunning()
    {
        var body = await factory.CreateClient().GetFromJsonAsync<JsonElement>("/version");

        // RENDER_GIT_COMMIT is set on Render; locally there is none.
        body.GetProperty("commit").GetString().Should().NotBeNullOrEmpty();
    }

    // Production: browser → Vercel edge → Render's proxy → app. Each proxy appends to X-Forwarded-For, so the app
    // must look two entries back to find the visitor; one entry back is the Vercel edge server.
    [Theory]
    [InlineData(2, false)] // each visitor has their own bucket
    [InlineData(1, true)]  // everyone behind the same edge server shares one
    public async Task RateLimits_ApplyPerVisitor_BehindBothProxies(int forwardLimit, bool secondVisitorIsLimited)
    {
        using var api = factory.EnsureDatabase().WithWebHostBuilder(b =>
        {
            b.UseSetting("ForwardedHeaders:ForwardLimit", forwardLimit.ToString());
            b.UseSetting("RateLimiting:AuthPermitLimit", "1");
        });
        var client = api.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });

        Task<HttpResponseMessage> LogInFrom(string visitor)
        {
            var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
            {
                Content = JsonContent.Create(new { email = "nobody@example.test", password = "Wr0ng!Password" }),
            };
            request.Headers.Add("X-Forwarded-For", $"{visitor}, 198.51.100.10"); // visitor, then the Vercel edge
            return client.SendAsync(request);
        }

        (await LogInFrom("203.0.113.1")).StatusCode.Should().NotBe(HttpStatusCode.TooManyRequests);
        var second = await LogInFrom("203.0.113.2");

        (second.StatusCode == HttpStatusCode.TooManyRequests).Should().Be(secondVisitorIsLimited);
    }
}

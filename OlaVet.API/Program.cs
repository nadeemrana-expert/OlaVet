// =============================================
// File: OlaVet.API/Program.cs
// Composition root: registers services, then builds the HTTP pipeline.
// Each Add* method is documented in Extensions/ApiServiceCollectionExtensions.cs.
//
// Configuration: non-secret values live in appsettings*.json. Secrets come from
// `dotnet user-secrets` in development and environment variables in production
// (e.g. JwtSettings__SecretKey). See README "Configuration".
// =============================================

using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using OlaVet.API.Configuration;
using OlaVet.API.Extensions;
using OlaVet.API.Middleware;
using OlaVet.Application;
using OlaVet.Infrastructure;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);
var isDevelopment = builder.Environment.IsDevelopment();

// Don't advertise the server technology in every response.
builder.WebHost.ConfigureKestrel(options => options.AddServerHeader = false);

if (!isDevelopment)
{
    // One JSON object per log line: easy for hosting platforms to parse, filter and search.
    builder.Logging.ClearProviders();
    builder.Logging.AddJsonConsole(options =>
    {
        options.IncludeScopes = true;
        options.UseUtcTimestamp = true;
        options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ ";
    });

    builder.Services.AddHsts(options =>
    {
        options.MaxAge = TimeSpan.FromDays(365);
        options.IncludeSubDomains = true;
    });
}

builder.Services
    .AddApiSettings(builder.Configuration)
    .AddOlaVetDbContext(builder.Configuration, isDevelopment)
    .AddApplicationServices()
    .AddInfrastructureServices()
    .AddApiControllers()
    .AddApiErrorHandling()
    .AddApiAuthentication()
    .AddApiAuthorization()
    .AddApiRateLimiting(builder.Configuration)
    .AddApiCors(builder.Configuration)
    .AddApiForwardedHeaders(builder.Configuration)
    .AddApiHealthChecks()
    .AddApiOpenApi();

var app = builder.Build();

if (!isDevelopment && app.Configuration.GetSection(CorsSettings.SectionName).Get<CorsSettings>()?.AllowedOrigins is not { Length: > 0 })
{
    app.Logger.LogWarning("No CORS origins configured (CorsSettings:AllowedOrigins); browsers on other origins can't call the API.");
}

// =============================================
// HTTP PIPELINE: order matters. Each request passes through these top to bottom.
// =============================================
app.UseForwardedHeaders();    // 1. first, so everything below sees the real client IP and https scheme
app.UseExceptionHandler();    // 2. turns exceptions thrown anywhere below into problem details
app.UseStatusCodePages();     // 3. gives empty error responses (e.g. 404 on an unknown route) a problem body

if (!isDevelopment)
{
    app.UseHsts();            // 4. tell browsers to only ever use https for this host
}

app.UseHttpsRedirection();    // 5.
app.UseSecurityHeaders();     // 6. nosniff, frame-deny, CSP, ...
app.UseRouting();             // 7. picks the endpoint, so the steps below can read its metadata
app.UseCors(CorsSettings.PolicyName); // 8. before auth: preflight requests carry no token
app.UseAuthentication();      // 9. who is calling?
app.UseRateLimiter();         // 10. after authentication, so limits can be per user rather than per IP
app.UseAuthorization();       // 11. may they do this?

app.MapControllers();

// Liveness: is the process alive? Checks nothing, so a database outage doesn't trigger restarts.
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false })
    .DisableRateLimiting();

// Readiness: can it serve traffic? Includes a database round-trip.
app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = check => check.Tags.Contains("ready") })
    .DisableRateLimiting();

// The commit this build came from (Render sets RENDER_GIT_COMMIT), so a deployment can wait until the new
// version is the one answering. Public on purpose: a commit id of a public repository tells nobody anything.
app.MapGet("/version", () => Results.Ok(new { commit = Environment.GetEnvironmentVariable("RENDER_GIT_COMMIT") ?? "unknown" }))
    .DisableRateLimiting()
    .ExcludeFromDescription();

if (isDevelopment)
{
    app.MapOpenApi();                                                  // /openapi/v1.json
    app.MapScalarApiReference(options => options.WithTitle("OlaVet API")); // /scalar
}

app.Run();

/// <summary>Exposed so integration tests can start the app with WebApplicationFactory&lt;Program&gt;.</summary>
public partial class Program;

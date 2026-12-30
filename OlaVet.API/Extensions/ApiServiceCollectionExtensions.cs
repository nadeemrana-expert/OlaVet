// =============================================
// File: OlaVet.API/Extensions/ApiServiceCollectionExtensions.cs
// One method per cross-cutting concern, so Program.cs reads as a table of contents.
// =============================================

using System.Diagnostics;
using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using OlaVet.API.Configuration;
using OlaVet.API.ErrorHandling;
using OlaVet.API.Filters;
using OlaVet.API.OpenApi;
using OlaVet.API.Security;
using OlaVet.Application.Common;
using OlaVet.Application.Security;
using OlaVet.Infrastructure.Data;

namespace OlaVet.API.Extensions;

public static class ApiServiceCollectionExtensions
{

    /// <summary>Strongly typed, validated settings. Missing secrets stop the app at startup with a clear message.</summary>
    public static IServiceCollection AddApiSettings(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<JwtSettings>()
            .Bind(configuration.GetSection(JwtSettings.SectionName))
            .Validate(s => s.SecretKey.Length >= 32,
                $"{JwtSettings.SectionName}:SecretKey must be set and at least 32 characters. " +
                "In development run: dotnet user-secrets set \"JwtSettings:SecretKey\" \"<value>\" --project OlaVet.API")
            .Validate(s => !string.IsNullOrWhiteSpace(s.Issuer) && !string.IsNullOrWhiteSpace(s.Audience),
                $"{JwtSettings.SectionName}:Issuer and Audience must be set.")
            .ValidateOnStart();

        services.Configure<FileUploadSettings>(configuration.GetSection(FileUploadSettings.SectionName));
        services.Configure<CorsSettings>(configuration.GetSection(CorsSettings.SectionName));
        services.AddOptions<ClinicSettings>()
            .Bind(configuration.GetSection(ClinicSettings.SectionName))
            .Validate(s => TryFindTimeZone(s.TimeZone), $"{ClinicSettings.SectionName}:TimeZone must be a valid IANA time zone id, e.g. Asia/Karachi.")
            .ValidateOnStart();

        // The clock services read, so time-dependent rules can be tested with a fake TimeProvider.
        services.AddSingleton(TimeProvider.System);
        return services;
    }

    private static bool TryFindTimeZone(string id)
    {
        try
        {
            TimeZoneInfo.FindSystemTimeZoneById(id);
            return true;
        }
        catch (Exception e) when (e is TimeZoneNotFoundException or InvalidTimeZoneException)
        {
            return false;
        }
    }

    /// <summary>Controllers, JSON conventions, request validation and the current-user accessor.</summary>
    public static IServiceCollection AddApiControllers(this IServiceCollection services)
    {
        // Services see the signed-in user through ICurrentUser, not HttpContext.
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, HttpCurrentUser>();

        services.AddControllers(options => options.Filters.Add<FluentValidationFilter>())
            .AddJsonOptions(options =>
            {
                // Enums travel as names ("Pending"), not numbers, so the API is self-describing.
                options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
            });

        return services;
    }

    /// <summary>
    /// RFC 9457 problem details for every error response: unhandled exceptions, validation failures and
    /// empty 4xx/5xx responses. Each carries a traceId that matches the server logs.
    /// </summary>
    public static IServiceCollection AddApiErrorHandling(this IServiceCollection services)
    {
        services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
        {
            context.ProblemDetails.Instance = $"{context.HttpContext.Request.Method} {context.HttpContext.Request.Path}";
            context.ProblemDetails.Extensions["traceId"] = Activity.Current?.Id ?? context.HttpContext.TraceIdentifier;
        });
        services.AddExceptionHandler<ApiExceptionHandler>();
        return services;
    }

    /// <summary>JWT bearer authentication, configured from the validated <see cref="JwtSettings"/>.</summary>
    public static IServiceCollection AddApiAuthentication(this IServiceCollection services)
    {
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();

        // Resolved lazily from DI, so a missing key fails through ValidateOnStart instead of here.
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtSettings>>((options, jwtOptions) =>
            {
                var jwt = jwtOptions.Value;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ValidIssuer = jwt.Issuer,
                    ValidAudience = jwt.Audience,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SecretKey)),
                    ClockSkew = TimeSpan.FromSeconds(30), // tolerate small clock drift between servers
                };

                options.Events = new JwtBearerEvents
                {
                    OnAuthenticationFailed = context =>
                    {
                        // Lets the client tell "expired, please refresh" apart from "invalid token".
                        if (context.Exception is SecurityTokenExpiredException)
                        {
                            context.Response.Headers["Token-Expired"] = "true";
                        }

                        return Task.CompletedTask;
                    },
                };
            });

        return services;
    }

    public static IServiceCollection AddApiAuthorization(this IServiceCollection services)
    {
        services.AddAuthorizationBuilder()
            .AddPolicy("AdminOnly", policy => policy.RequireRole(RoleNames.Admin))
            .AddPolicy("VetOnly", policy => policy.RequireRole(RoleNames.Vet, RoleNames.Admin))
            .AddPolicy("PetOwnerOnly", policy => policy.RequireRole(RoleNames.PetOwner, RoleNames.Admin))
            .AddPolicy("CanManageVets", policy => policy.RequireAssertion(context =>
                context.User.HasClaim("permission", Permissions.VetsManage) ||
                context.User.HasClaim("permission", Permissions.AdminFullAccess)))
            .AddPolicy("CanManageUsers", policy => policy.RequireAssertion(context =>
                context.User.HasClaim("permission", Permissions.AdminUserManagement) ||
                context.User.HasClaim("permission", Permissions.AdminFullAccess)));

        return services;
    }

    /// <summary>
    /// Rate limits are partitioned per client: by user id when signed in, otherwise by IP address
    /// (the real client IP, thanks to the forwarded-headers middleware). A single shared bucket would let one
    /// client exhaust the limit for everyone.
    /// </summary>
    public static IServiceCollection AddApiRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        var limits = configuration.GetSection(RateLimitSettings.SectionName).Get<RateLimitSettings>() ?? new RateLimitSettings();

        static string ClientIp(HttpContext context) => context.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        // "sub" from the token arrives as ClaimTypes.NameIdentifier (JwtBearer's inbound claim mapping).
        static string ClientKey(HttpContext context)
        {
            var userId = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
            return userId is null ? $"ip:{ClientIp(context)}" : $"user:{userId}";
        }

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            // Every request: 300 per minute per client (by default). A page makes up to ten, a long list one for each changed row.
            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
                RateLimitPartition.GetFixedWindowLimiter(ClientKey(context), _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = limits.GlobalPermitLimit,
                    Window = TimeSpan.FromMinutes(1),
                }));

            // Login/registration: 10 per 5 minutes per IP (by default), to slow down password guessing.
            options.AddPolicy(RateLimitPolicies.Auth, context =>
                RateLimitPartition.GetFixedWindowLimiter($"ip:{ClientIp(context)}", _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = limits.AuthPermitLimit,
                    Window = TimeSpan.FromMinutes(limits.AuthWindowMinutes),
                }));

            // Uploads: 20 per 10 minutes per client.
            options.AddPolicy(RateLimitPolicies.FileUpload, context =>
                RateLimitPartition.GetFixedWindowLimiter(ClientKey(context), _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = limits.FileUploadPermitLimit,
                    Window = TimeSpan.FromMinutes(10),
                }));

            options.OnRejected = async (context, cancellationToken) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    context.HttpContext.Response.Headers.RetryAfter = ((int)retryAfter.TotalSeconds).ToString();
                }

                var problemDetails = context.HttpContext.RequestServices.GetRequiredService<IProblemDetailsService>();
                await problemDetails.WriteAsync(new ProblemDetailsContext
                {
                    HttpContext = context.HttpContext,
                    ProblemDetails = new ProblemDetails
                    {
                        Status = StatusCodes.Status429TooManyRequests,
                        Title = "Too many requests",
                        Detail = "Too many requests. Please wait and try again.",
                    },
                });
            };
        });

        return services;
    }

    /// <summary>
    /// The browser frontend (Vercel in production, localhost:4200 in development) is a different origin, so it
    /// needs CORS. Credentials are allowed because the refresh token travels in an HttpOnly cookie; that's
    /// also why origins must be listed explicitly ("*" is not permitted together with credentials).
    /// </summary>
    public static IServiceCollection AddApiCors(this IServiceCollection services, IConfiguration configuration)
    {
        var origins = configuration.GetSection(CorsSettings.SectionName).Get<CorsSettings>()?.AllowedOrigins ?? [];

        services.AddCors(options => options.AddPolicy(CorsSettings.PolicyName, policy => policy
            .WithOrigins(origins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials()
            .WithExposedHeaders("Token-Expired", "Retry-After")
            .SetPreflightMaxAge(TimeSpan.FromMinutes(10))));

        return services;
    }

    /// <summary>
    /// Behind Render's (or any) reverse proxy, the app sees the proxy's IP and plain HTTP. Forwarded headers
    /// restore the real client IP (used by rate limiting and logs) and the original https scheme (used by
    /// HTTPS redirection and HSTS).
    /// </summary>
    public static IServiceCollection AddApiForwardedHeaders(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

            // How many proxies stand in front of the app, each adding one X-Forwarded-For entry. Behind Vercel's
            // rewrite and Render's proxy that is 2: with the default of 1 every request would seem to come from a
            // Vercel edge server, and all users would share one rate-limit bucket. See docs/deployment.md.
            options.ForwardLimit = configuration.GetValue("ForwardedHeaders:ForwardLimit", 1);

            // The platform's proxy addresses aren't known in advance. Trusting any forwarder is safe only because
            // the container is reachable solely through the platform's proxy, never directly.
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
        });

        return services;
    }

    /// <summary>
    /// /health/live: the process is up (no dependencies checked, so a slow database never restarts the app).
    /// /health/ready: the app can serve traffic, including a database round-trip.
    /// </summary>
    public static IServiceCollection AddApiHealthChecks(this IServiceCollection services)
    {
        services.AddHealthChecks()
            .AddDbContextCheck<OlaVetDbContext>("database", HealthStatus.Unhealthy, tags: ["ready"]);
        return services;
    }

    /// <summary>OpenAPI document generated by ASP.NET Core itself (the .NET 9+ replacement for Swashbuckle).</summary>
    public static IServiceCollection AddApiOpenApi(this IServiceCollection services)
    {
        services.AddOpenApi(options =>
        {
            options.AddDocumentTransformer((document, _, _) =>
            {
                document.Info.Title = "OlaVet API";
                document.Info.Description = "Pet healthcare platform API. Authenticate with POST /api/auth/login.";
                return Task.CompletedTask;
            });
            options.AddDocumentTransformer<BearerSecuritySchemeTransformer>();
        });

        return services;
    }
}

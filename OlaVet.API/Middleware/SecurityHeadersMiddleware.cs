namespace OlaVet.API.Middleware;

/// <summary>
/// Adds standard security response headers. The API only returns JSON, so the policy can be very strict:
/// nothing may be loaded, framed or sniffed.
/// <para>
/// This replaces the old XssProtectionMiddleware. Rejecting requests whose text matched "&lt;script" or
/// "on…=" was both easy to bypass and blocked legitimate input. The standard defence against XSS is to
/// encode output where it's rendered (Angular does this by default) and to set headers like these.
/// The deprecated X-XSS-Protection header is no longer sent.
/// </para>
/// </summary>
public sealed class SecurityHeadersMiddleware(RequestDelegate next)
{
    // The interactive API docs (development only) need scripts and styles, so they are exempt from the CSP.
    private static readonly PathString[] DocumentationPaths = ["/scalar", "/openapi"];

    public Task InvokeAsync(HttpContext context)
    {
        context.Response.OnStarting(() =>
        {
            var headers = context.Response.Headers;
            headers.XContentTypeOptions = "nosniff";
            headers.XFrameOptions = "DENY";
            headers["Referrer-Policy"] = "no-referrer";
            headers["Cross-Origin-Opener-Policy"] = "same-origin";
            headers["Permissions-Policy"] = "camera=(), geolocation=(), microphone=(), payment=()";

            if (!DocumentationPaths.Any(p => context.Request.Path.StartsWithSegments(p)))
            {
                headers.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'";
            }

            return Task.CompletedTask;
        });

        return next(context);
    }
}

public static class SecurityHeadersMiddlewareExtensions
{
    public static IApplicationBuilder UseSecurityHeaders(this IApplicationBuilder app) =>
        app.UseMiddleware<SecurityHeadersMiddleware>();
}

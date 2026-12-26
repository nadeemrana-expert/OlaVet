using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using OlaVet.API.ErrorHandling;
using OlaVet.Application.Exceptions;

namespace OlaVet.Tests.Api;

public class ApiExceptionHandlerTests
{
    public static TheoryData<Exception, int> KnownExceptions => new()
    {
        { new NotFoundException("Pet", 42), StatusCodes.Status404NotFound },
        { new ConflictException("Email already registered"), StatusCodes.Status409Conflict },
        { new InsufficientFundsException(500, 100), StatusCodes.Status422UnprocessableEntity },
        { new UnauthorizedException(), StatusCodes.Status403Forbidden },
        { new ValidationException("Name", "Name is required"), StatusCodes.Status400BadRequest },
        { new DbUpdateConcurrencyException(), StatusCodes.Status409Conflict },
    };

    [Theory]
    [MemberData(nameof(KnownExceptions))]
    public async Task KnownExceptions_MapToTheirStatusCodes(Exception exception, int expectedStatus)
    {
        var (status, body) = await Handle(exception);

        status.Should().Be(expectedStatus);
        body.GetProperty("status").GetInt32().Should().Be(expectedStatus);
    }

    [Fact]
    public async Task UnexpectedException_Returns500_WithoutLeakingDetails()
    {
        var (status, body) = await Handle(new InvalidOperationException("connection string Host=secret-host;Password=hunter2"));

        status.Should().Be(StatusCodes.Status500InternalServerError);
        body.GetRawText().Should().NotContain("hunter2").And.NotContain("secret-host");
        body.GetProperty("detail").GetString().Should().Be("An unexpected error occurred.");
    }

    [Fact]
    public async Task ValidationException_IncludesFieldErrors()
    {
        var (_, body) = await Handle(new ValidationException("Email", "Invalid email format"));

        body.GetProperty("errors").GetProperty("Email")[0].GetString().Should().Be("Invalid email format");
    }

    private static async Task<(int Status, JsonElement Body)> Handle(Exception exception)
    {
        var services = new ServiceCollection().AddLogging().AddProblemDetails().BuildServiceProvider();
        var context = new DefaultHttpContext { RequestServices = services };
        context.Response.Body = new MemoryStream();

        var handler = new ApiExceptionHandler(
            services.GetRequiredService<IProblemDetailsService>(), NullLogger<ApiExceptionHandler>.Instance);
        (await handler.TryHandleAsync(context, exception, CancellationToken.None)).Should().BeTrue();

        context.Response.Body.Position = 0;
        var body = await JsonSerializer.DeserializeAsync<JsonElement>(context.Response.Body);
        return (context.Response.StatusCode, body);
    }
}

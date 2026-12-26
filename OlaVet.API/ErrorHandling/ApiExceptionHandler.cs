using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using OlaVet.Application.Exceptions;

namespace OlaVet.API.ErrorHandling;

/// <summary>
/// Turns exceptions into RFC 9457 "problem details" responses (application/problem+json).
/// <para>
/// Known exception types map to a precise status code with a message that is safe to show. Anything else is a
/// bug: it is logged with full detail, and the client gets a generic 500 plus a <c>traceId</c> to quote in a
/// bug report. Exception messages and stack traces are never sent to clients.
/// </para>
/// </summary>
public sealed class ApiExceptionHandler(IProblemDetailsService problemDetails, ILogger<ApiExceptionHandler> logger)
    : IExceptionHandler
{
    // PostgreSQL error codes: https://www.postgresql.org/docs/current/errcodes-appendix.html
    private const string UniqueViolation = "23505";
    private const string ForeignKeyViolation = "23503";
    private const string CheckViolation = "23514";

    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is OperationCanceledException && context.RequestAborted.IsCancellationRequested)
        {
            // The client went away; there is nobody to answer and nothing went wrong on our side.
            logger.LogInformation("Request {Method} {Path} was cancelled by the client", context.Request.Method, context.Request.Path);
            return true;
        }

        var problem = Map(exception);
        if (problem.Status >= StatusCodes.Status500InternalServerError)
        {
            logger.LogError(exception, "Unhandled exception for {Method} {Path}", context.Request.Method, context.Request.Path);
        }
        else
        {
            logger.LogWarning("{ExceptionType} for {Method} {Path}: {Message}",
                exception.GetType().Name, context.Request.Method, context.Request.Path, exception.Message);
        }

        context.Response.StatusCode = problem.Status ?? StatusCodes.Status500InternalServerError;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = problem,
            Exception = exception,
        });
    }

    private static ProblemDetails Map(Exception exception) => exception switch
    {
        ValidationException e => new ValidationProblemDetails(e.Errors)
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "One or more validation errors occurred.",
        },
        FluentValidation.ValidationException e => new ValidationProblemDetails(
            e.Errors.GroupBy(f => f.PropertyName).ToDictionary(g => g.Key, g => g.Select(f => f.ErrorMessage).ToArray()))
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "One or more validation errors occurred.",
        },
        NotFoundException e => Problem(StatusCodes.Status404NotFound, "Not found", e.Message),
        UnauthorizedException e => Problem(StatusCodes.Status403Forbidden, "Forbidden", e.Message),
        ConflictException e => Problem(StatusCodes.Status409Conflict, "Conflict", e.Message),
        BusinessRuleException e => Problem(StatusCodes.Status422UnprocessableEntity, "Business rule violated", e.Message),
        DbUpdateConcurrencyException => Problem(StatusCodes.Status409Conflict, "Concurrent update",
            "The record was changed by someone else. Reload it and try again."),
        DbUpdateException { InnerException: PostgresException pg } => pg.SqlState switch
        {
            UniqueViolation => Problem(StatusCodes.Status409Conflict, "Duplicate", "A record with the same unique value already exists."),
            ForeignKeyViolation => Problem(StatusCodes.Status409Conflict, "Related record",
                "The record references, or is referenced by, another record that prevents this change."),
            CheckViolation => Problem(StatusCodes.Status400BadRequest, "Invalid value", "A value is outside its allowed range."),
            _ => ServerError(),
        },
        _ => ServerError(),
    };

    private static ProblemDetails Problem(int status, string title, string detail) =>
        new() { Status = status, Title = title, Detail = detail };

    private static ProblemDetails ServerError() =>
        Problem(StatusCodes.Status500InternalServerError, "Server error", "An unexpected error occurred.");
}

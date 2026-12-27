// =============================================
// File: OlaVet.Application/Common/Result.cs
// The outcome of an application operation: a value, or an error with a kind.
// =============================================

namespace OlaVet.Application.Common;

/// <summary>
/// What kind of failure an operation had. The API maps each kind to an HTTP status code
/// (see ResultExtensions in OlaVet.API), so services never deal with HTTP.
/// </summary>
public enum ErrorType
{
    /// <summary>The request can't be carried out as asked (400).</summary>
    Failure,

    /// <summary>Input is invalid (400).</summary>
    Validation,

    /// <summary>The resource doesn't exist, or the caller may not know it exists (404).</summary>
    NotFound,

    /// <summary>The caller is signed in but may not do this (403).</summary>
    Forbidden,

    /// <summary>The request conflicts with the current state, e.g. a duplicate (409).</summary>
    Conflict,
}

/// <summary>
/// Expected failures (not found, not allowed, invalid) are returned as values rather than thrown, so callers
/// can't forget to handle them and the happy path stays free of try/catch. Exceptions remain for bugs and
/// infrastructure failures.
/// </summary>
public class Result<T>
{
    public bool IsSuccess { get; private init; }
    public bool IsFailure => !IsSuccess;
    public T? Data { get; private init; }
    public string? Error { get; private init; }
    public ErrorType ErrorType { get; private init; }
    public List<string> Errors { get; private init; } = [];

    private Result() { }

    public static Result<T> Success(T data) => new() { IsSuccess = true, Data = data };

    public static Result<T> Failure(string error, ErrorType type = ErrorType.Failure) =>
        new() { IsSuccess = false, Error = error, ErrorType = type, Errors = [error] };

    public static Result<T> Failure(IEnumerable<string> errors)
    {
        var list = errors.ToList();
        return new() { IsSuccess = false, Error = list.FirstOrDefault(), ErrorType = ErrorType.Validation, Errors = list };
    }

    public static Result<T> NotFound(string error) => Failure(error, ErrorType.NotFound);
    public static Result<T> Forbidden(string error = "You don't have access to this resource.") => Failure(error, ErrorType.Forbidden);
    public static Result<T> Conflict(string error) => Failure(error, ErrorType.Conflict);

    /// <summary>Passes this failure on as a result of another type (it has no value to convert).</summary>
    public Result<TOther> As<TOther>() => IsSuccess
        ? throw new InvalidOperationException("Only a failed result can be re-typed.")
        : Result<TOther>.Failure(Error!, ErrorType);

    public static implicit operator Result<T>(T data) => Success(data);
}

public class Result
{
    public bool IsSuccess { get; private init; }
    public bool IsFailure => !IsSuccess;
    public string? Error { get; private init; }
    public ErrorType ErrorType { get; private init; }
    public List<string> Errors { get; private init; } = [];

    private Result() { }

    public static Result Success() => new() { IsSuccess = true };

    public static Result Failure(string error, ErrorType type = ErrorType.Failure) =>
        new() { IsSuccess = false, Error = error, ErrorType = type, Errors = [error] };

    public static Result Failure(IEnumerable<string> errors)
    {
        var list = errors.ToList();
        return new() { IsSuccess = false, Error = list.FirstOrDefault(), ErrorType = ErrorType.Validation, Errors = list };
    }

    public static Result NotFound(string error) => Failure(error, ErrorType.NotFound);
    public static Result Forbidden(string error = "You don't have access to this resource.") => Failure(error, ErrorType.Forbidden);
    public static Result Conflict(string error) => Failure(error, ErrorType.Conflict);

    /// <summary>The same failure as a <see cref="Result{T}"/>, to return from a method that produces a value.</summary>
    public Result<T> As<T>() => IsSuccess
        ? throw new InvalidOperationException("Only a failed result can be re-typed.")
        : Result<T>.Failure(Error!, ErrorType);
}

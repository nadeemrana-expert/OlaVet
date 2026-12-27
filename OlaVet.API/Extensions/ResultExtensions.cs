using Microsoft.AspNetCore.Mvc;
using OlaVet.Application.Common;

namespace OlaVet.API.Extensions;

/// <summary>
/// Turns service results into HTTP responses: one place decides which <see cref="ErrorType"/> becomes which
/// status code, and every failure is an RFC 9457 problem response.
/// </summary>
public static class ResultExtensions
{
    public static IActionResult ToActionResult<T>(this ControllerBase controller, Result<T> result,
        Func<T, IActionResult>? onSuccess = null) =>
        result.IsSuccess
            ? onSuccess?.Invoke(result.Data!) ?? controller.Ok(result.Data)
            : controller.ToProblem(result.ErrorType, result.Error, result.Errors);

    public static IActionResult ToActionResult(this ControllerBase controller, Result result,
        Func<IActionResult>? onSuccess = null) =>
        result.IsSuccess
            ? onSuccess?.Invoke() ?? controller.NoContent()
            : controller.ToProblem(result.ErrorType, result.Error, result.Errors);

    /// <summary>
    /// Sends a file as a download (Content-Disposition: attachment, so a browser saves it rather than rendering it
    /// in the API's origin). Files here are medical, so no cache may keep a copy.
    /// </summary>
    public static IActionResult ToFileResult(this ControllerBase controller, Result<FileDownload> result)
    {
        if (!result.IsSuccess)
        {
            return controller.ToProblem(result.ErrorType, result.Error, result.Errors);
        }

        controller.Response.Headers.CacheControl = "private, no-store";
        return controller.File(result.Data!.Content, result.Data.ContentType, result.Data.FileName);
    }

    private static IActionResult ToProblem(this ControllerBase controller, ErrorType type, string? error, List<string> errors)
    {
        var (status, title) = type switch
        {
            ErrorType.NotFound => (StatusCodes.Status404NotFound, "Not found"),
            ErrorType.Forbidden => (StatusCodes.Status403Forbidden, "Forbidden"),
            ErrorType.Conflict => (StatusCodes.Status409Conflict, "Conflict"),
            ErrorType.Validation => (StatusCodes.Status400BadRequest, "One or more validation errors occurred."),
            _ => (StatusCodes.Status400BadRequest, "Request failed"),
        };

        if (type == ErrorType.Validation && errors.Count > 1)
        {
            var modelState = new Microsoft.AspNetCore.Mvc.ModelBinding.ModelStateDictionary();
            errors.ForEach(e => modelState.AddModelError(string.Empty, e));
            return controller.ValidationProblem(modelState);
        }

        return controller.Problem(statusCode: status, title: title, detail: error);
    }
}

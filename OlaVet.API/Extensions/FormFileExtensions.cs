using OlaVet.Application.Common;

namespace OlaVet.API.Extensions;

public static class FormFileExtensions
{
    /// <summary>The upload as the application layer takes it. The caller disposes <paramref name="content"/>.</summary>
    public static FileUpload ToUpload(this IFormFile file, Stream content) => new(file.FileName, content);
}

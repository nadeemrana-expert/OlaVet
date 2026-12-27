using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Common;

/// <summary>
/// A file as a client sent it, not yet checked. The API builds it from the multipart form, so the application
/// layer doesn't depend on ASP.NET Core's <c>IFormFile</c>. The caller owns (and disposes) the stream.
/// </summary>
public sealed record FileUpload(string FileName, Stream Content);

/// <summary>A file ready to send back to the client.</summary>
public sealed record FileDownload(string FileName, string ContentType, byte[] Content);

/// <summary>
/// The file types the API accepts, each recognised by its first bytes ("magic number"). The type is decided from
/// the content, never from the name or the client's Content-Type header, both of which the client controls.
/// </summary>
public static class FileTypes
{
    public sealed record FileType(string ContentType, string[] Extensions, Func<ReadOnlyMemory<byte>, bool> Matches);

    public static readonly IReadOnlyList<FileType> Accepted =
    [
        new("application/pdf", [".pdf"], b => StartsWith(b, "%PDF-"u8)),
        new("image/png", [".png"], b => StartsWith(b, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])),
        new("image/jpeg", [".jpg", ".jpeg"], b => StartsWith(b, [0xFF, 0xD8, 0xFF])),
        new("image/webp", [".webp"], b => StartsWith(b, "RIFF"u8) && b.Length >= 12 && b.Span[8..12].SequenceEqual("WEBP"u8)),
    ];

    public static string AcceptedExtensions => string.Join(", ", Accepted.SelectMany(t => t.Extensions));

    /// <summary>The type whose signature the content starts with, or null.</summary>
    public static FileType? Detect(ReadOnlyMemory<byte> content) => Accepted.FirstOrDefault(t => t.Matches(content));

    private static bool StartsWith(ReadOnlyMemory<byte> content, ReadOnlySpan<byte> signature) =>
        content.Span.StartsWith(signature);
}

public static class StoredFileRepositoryExtensions
{
    /// <summary>The file with its bytes, ready to send; NotFound with <paramref name="missing"/> if there is none.</summary>
    public static async Task<Result<FileDownload>> DownloadAsync(this IStoredFileRepository files, StoredFile? file,
        string missing, CancellationToken ct = default)
    {
        var content = file is null ? null : await files.GetContentAsync(file.StoredFileId, ct);
        return content is null
            ? Result<FileDownload>.NotFound(missing)
            : new FileDownload(file!.FileName, file.ContentType, content);
    }
}

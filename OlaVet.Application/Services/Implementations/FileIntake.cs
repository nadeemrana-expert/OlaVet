using System.Security.Cryptography;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Entities;

namespace OlaVet.Application.Services.Implementations;

public class FileIntake(IOptions<FileUploadSettings> settings, ICurrentUser currentUser, TimeProvider clock) : IFileIntake
{
    private const int MaxFileNameLength = 255;

    public async Task<Result<StoredFile>> AcceptAsync(FileUpload upload, CancellationToken ct = default)
    {
        var max = settings.Value.MaxFileSizeBytes;

        // Read at most one byte past the limit: enough to know it's too big without buffering an endless stream,
        // and it doesn't rely on the length the client declared.
        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        int read;
        while ((read = await upload.Content.ReadAsync(chunk.AsMemory(0, (int)Math.Min(chunk.Length, max + 1 - buffer.Length)), ct)) > 0)
        {
            buffer.Write(chunk, 0, read);
            if (buffer.Length > max)
            {
                return Invalid($"The file is larger than the {max / (1024 * 1024)} MB limit.");
            }
        }

        if (buffer.Length == 0)
        {
            return Invalid("The file is empty.");
        }

        var content = buffer.ToArray();
        if (FileTypes.Detect(content) is not { } type)
        {
            return Invalid($"Only these file types are accepted: {FileTypes.AcceptedExtensions}.");
        }

        var name = SafeFileName(upload.FileName, type);
        if (!type.Extensions.Contains(Path.GetExtension(name), StringComparer.OrdinalIgnoreCase))
        {
            return Invalid($"The file's content is {type.ContentType}, which doesn't match its name \"{name}\".");
        }

        return new StoredFile
        {
            StoredFileId = Guid.CreateVersion7(),
            FileName = name,
            ContentType = type.ContentType,
            SizeBytes = content.Length,
            Sha256 = Convert.ToHexStringLower(SHA256.HashData(content)),
            UploadedByUserId = currentUser.UserId,
            UploadedAt = clock.GetUtcNow().UtcDateTime,
            Content = new StoredFileContent { Data = content },
        };
    }

    /// <summary>
    /// The name without any folder part (from either kind of slash) or control characters, at most 255 characters.
    /// A file with no usable name gets "file" plus the extension for its type. It is only ever used as a
    /// download's name; files are stored by id, so a name can't point anywhere.
    /// </summary>
    private static string SafeFileName(string? fileName, FileTypes.FileType type)
    {
        var name = new string(Path.GetFileName((fileName ?? string.Empty).Replace('\\', '/'))
            .Where(c => !char.IsControl(c)).ToArray()).Trim();

        if (name.Length == 0 || name == Path.GetExtension(name))
        {
            return "file" + type.Extensions[0];
        }

        if (name.Length > MaxFileNameLength)
        {
            var extension = Path.GetExtension(name);
            name = name[..(MaxFileNameLength - extension.Length)] + extension;
        }

        return name;
    }

    private static Result<StoredFile> Invalid(string error) => Result<StoredFile>.Failure(error, ErrorType.Validation);
}

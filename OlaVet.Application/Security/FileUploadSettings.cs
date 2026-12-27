namespace OlaVet.Application.Security;

/// <summary>
/// Upload limits, from the "FileUploadSettings" configuration section. Which file types are accepted is not
/// configurable: each one needs a content check in code (see <c>FileTypes</c>).
/// </summary>
public class FileUploadSettings
{
    public const string SectionName = "FileUploadSettings";

    /// <summary>Largest file accepted, in bytes (default 5 MB). Files are kept in the database, so keep it modest.</summary>
    public long MaxFileSizeBytes { get; set; } = 5 * 1024 * 1024;
}

namespace OlaVet.API.Configuration;

/// <summary>
/// The request-size cap on upload endpoints. It is only an outer guard that stops a huge body early; the real,
/// configurable limit on the file itself is FileUploadSettings.MaxFileSizeBytes, checked by the application.
/// </summary>
public static class UploadLimits
{
    public const long MaxRequestBytes = 10 * 1024 * 1024;
}

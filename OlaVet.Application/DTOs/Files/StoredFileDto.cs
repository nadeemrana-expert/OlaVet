namespace OlaVet.Application.DTOs.Files;

/// <summary>
/// An attachment's details. There is no id or URL: a file is downloaded through what it is attached to, which
/// is where the access check happens.
/// </summary>
public record StoredFileDto
{
    public string FileName { get; init; } = string.Empty;
    public string ContentType { get; init; } = string.Empty;
    public long SizeBytes { get; init; }
    public DateTime UploadedAt { get; init; }
}

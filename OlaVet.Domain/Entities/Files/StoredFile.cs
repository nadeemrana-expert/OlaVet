namespace OlaVet.Domain.Entities;

/// <summary>
/// An uploaded file's metadata. Its bytes live in <see cref="StoredFileContent"/>, a separate table, so loading a
/// record and its attachment's name never reads the file itself.
/// <para>
/// A file has no access rules of its own: it is reached only through what it is attached to (a medical record or
/// a lab test), and whoever may see that may download it.
/// </para>
/// </summary>
public class StoredFile
{
    public Guid StoredFileId { get; set; }

    /// <summary>The name the uploader gave it, without any folder part. Used only as the download's name.</summary>
    public string FileName { get; set; } = string.Empty;

    /// <summary>Decided from the file's content when it was uploaded, not from what the client claimed.</summary>
    public string ContentType { get; set; } = string.Empty;

    public long SizeBytes { get; set; }

    /// <summary>Lower-case hex SHA-256 of the content, to check integrity or spot duplicates.</summary>
    public string Sha256 { get; set; } = string.Empty;

    public int UploadedByUserId { get; set; }
    public DateTime UploadedAt { get; set; }

    public virtual StoredFileContent Content { get; set; } = null!;
}

/// <summary>The bytes of a <see cref="StoredFile"/>.</summary>
public class StoredFileContent
{
    public Guid StoredFileId { get; set; }
    public byte[] Data { get; set; } = [];
}

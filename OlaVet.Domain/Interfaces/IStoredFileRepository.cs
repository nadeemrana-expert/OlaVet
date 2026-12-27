using OlaVet.Domain.Entities;

namespace OlaVet.Domain.Interfaces;

/// <summary>
/// Uploaded files. Adding and removing take effect with the unit of work's next SaveChangesAsync, together with
/// the record the file is attached to.
/// </summary>
public interface IStoredFileRepository
{
    void Add(StoredFile file);
    void Remove(StoredFile file);

    /// <summary>The file's bytes, or null if there is no such file.</summary>
    Task<byte[]?> GetContentAsync(Guid storedFileId, CancellationToken cancellationToken = default);
}

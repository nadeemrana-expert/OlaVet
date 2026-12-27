using OlaVet.Application.Common;
using OlaVet.Domain.Entities;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>Checks an upload and turns it into a <see cref="StoredFile"/> ready to attach and save.</summary>
public interface IFileIntake
{
    /// <summary>
    /// A validation failure if the file is empty, too large, of a type we don't accept, or doesn't match its
    /// extension. On success the file isn't saved yet: it is saved with the record it is attached to.
    /// </summary>
    Task<Result<StoredFile>> AcceptAsync(FileUpload upload, CancellationToken ct = default);
}

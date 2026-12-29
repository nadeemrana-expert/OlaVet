
// =============================================
// File: OlaVet.Domain/Interfaces/IVetRepository.cs
// Specific repository for Vet entity
// =============================================

using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;

namespace OlaVet.Domain.Interfaces;

public enum VetSort
{
    Name,

    /// <summary>Best first; vets without reviews come last.</summary>
    Rating,

    /// <summary>Lowest first.</summary>
    Fee,

    /// <summary>Most years first.</summary>
    Experience,
}

/// <summary>Which vets to list, and in what order. Unset (null) properties don't filter.</summary>
public sealed record VetFilter
{
    /// <summary>Leave out vets who don't take bookings (<see cref="Vet.TakesBookings"/>).</summary>
    public bool BookableOnly { get; init; }

    /// <summary>Part of the name, the specialization or the clinic's address, in any case.</summary>
    public string? Search { get; init; }

    public string? Specialization { get; init; }
    public VetSort Sort { get; init; }
}

/// <summary>A vet's weekly windows and the times already booked (UTC) in some period.</summary>
public sealed record VetDiary(IReadOnlyCollection<VetAvailability> Windows, IReadOnlySet<DateTime> BookedUtc);

public interface IVetRepository : IRepository<Vet>
{
    /// <summary>
    /// Get vet with qualifications and services
    /// </summary>
    Task<Vet?> GetWithDetailsAsync(int vetId);

    Task<PagedResult<Vet>> GetPagedAsync(VetFilter filter, int page, int pageSize, CancellationToken cancellationToken = default);

    /// <summary>The specializations of the vets a list shows, each once, by name.</summary>
    Task<IReadOnlyList<string>> GetSpecializationsAsync(bool bookableOnly, CancellationToken cancellationToken = default);

    /// <summary>The diaries of these vets, with the visits booked from <paramref name="fromUtc"/> until <paramref name="toUtc"/>.</summary>
    Task<IReadOnlyDictionary<int, VetDiary>> GetDiariesAsync(IReadOnlyCollection<int> vetIds, DateTime fromUtc, DateTime toUtc,
        CancellationToken cancellationToken = default);
    
    /// <summary>
    /// Search vets by name or specialization
    /// </summary>
    /// <param name="bookableOnly">Leave out vets who don't take bookings (<see cref="Vet.TakesBookings"/>).</param>
    Task<IEnumerable<Vet>> SearchAsync(string searchTerm, bool bookableOnly);
    
    /// <summary>
    /// Get vets by specialization
    /// </summary>
    Task<IEnumerable<Vet>> GetBySpecializationAsync(string specialization, bool bookableOnly);
    
    /// <summary>
    /// Vets taking bookings whose schedule covers a local date and time
    /// </summary>
    Task<IEnumerable<Vet>> GetAvailableVetsAsync(DateTime dateTime);
    
    /// <summary>
    /// The best rated vets who take bookings
    /// </summary>
    Task<IEnumerable<Vet>> GetTopRatedAsync(int count = 10);

    /// <summary>Which of these vets take bookings (<see cref="Vet.TakesBookings"/>).</summary>
    Task<IReadOnlySet<int>> GetTakingBookingsAsync(IReadOnlyCollection<int> vetIds, CancellationToken cancellationToken = default);
}
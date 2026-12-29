
// =============================================
// File: OlaVet.Domain/Interfaces/IVetRepository.cs
// Specific repository for Vet entity
// =============================================

using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;

namespace OlaVet.Domain.Interfaces;

public interface IVetRepository : IRepository<Vet>
{
    /// <summary>
    /// Get vet with qualifications and services
    /// </summary>
    Task<Vet?> GetWithDetailsAsync(int vetId);
    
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
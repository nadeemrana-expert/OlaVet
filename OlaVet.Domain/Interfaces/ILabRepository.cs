// =============================================
// File: OlaVet.Domain/Interfaces/ILabRepository.cs
// Specific repository for Lab entity
// =============================================

using OlaVet.Domain.Entities;

namespace OlaVet.Domain.Interfaces;

/// <summary>
/// Lab-specific repository methods
/// </summary>
public interface ILabRepository : IRepository<Lab>
{
    /// <summary>The lab's most recent appointments (optionally one owner's only), with pet and owner.</summary>
    Task<IEnumerable<LabAppointment>> GetRecentAppointmentsAsync(int labId, int? petOwnerId, int take);

    Task<int> CountAppointmentsAsync(int labId, int? petOwnerId);
    
    /// <summary>
    /// Search labs by name or specialization
    /// </summary>
    Task<IEnumerable<Lab>> SearchAsync(string searchTerm, bool includeClosed);
    
    /// <summary>
    /// Get labs by specialization
    /// </summary>
    Task<IEnumerable<Lab>> GetBySpecializationAsync(string specialization);
    
    /// <summary>
    /// Get top rated labs
    /// </summary>
    Task<IEnumerable<Lab>> GetTopRatedAsync(int count = 10);
    
}

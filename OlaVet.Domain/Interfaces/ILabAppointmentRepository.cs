// =============================================
// File: OlaVet.Domain/Interfaces/ILabAppointmentRepository.cs
// Specific repository for LabAppointment entity
// =============================================

using OlaVet.Domain.Entities;

using OlaVet.Domain.Common;
namespace OlaVet.Domain.Interfaces;

/// <summary>
/// Lab appointment-specific repository methods
/// </summary>
public interface ILabAppointmentRepository : IRepository<LabAppointment>
{
    /// <summary>
    /// Get lab appointment with all details
    /// </summary>
    Task<LabAppointment?> GetWithDetailsAsync(int appointmentId);

    /// <summary>A page of appointments matching the filter, with pet, owner, lab and tests.</summary>
    Task<PagedResult<LabAppointment>> GetPagedAsync(LabAppointmentFilter filter, int page, int pageSize, bool newestFirst,
        CancellationToken cancellationToken = default);

    /// <summary>All appointments matching the filter (soonest first), with pet, owner, lab and tests.</summary>
    Task<IReadOnlyList<LabAppointment>> ListAsync(LabAppointmentFilter filter, CancellationToken cancellationToken = default);
    
    /// <summary>
    /// Get lab appointments for a specific lab on a date
    /// </summary>
    Task<IEnumerable<LabAppointment>> GetByLabAndDateAsync(int labId, DateTime date);
    
    /// <summary>
    /// Get lab appointments for a pet owner
    /// </summary>
    Task<IEnumerable<LabAppointment>> GetByOwnerIdAsync(int ownerId);
    
    /// <summary>
    /// Get lab appointments for a pet
    /// </summary>
    Task<IEnumerable<LabAppointment>> GetByPetIdAsync(int petId);
    
    /// <summary>
    /// Get upcoming lab appointments
    /// </summary>
    Task<IEnumerable<LabAppointment>> GetUpcomingAsync(int days = 7);
    
    /// <summary>
    /// Get completed lab appointments with results
    /// </summary>
    Task<IEnumerable<LabAppointment>> GetCompletedWithResultsAsync();
    
    /// <summary>
    /// Get appointments awaiting results
    /// </summary>
    Task<IEnumerable<LabAppointment>> GetAwaitingResultsAsync();
}

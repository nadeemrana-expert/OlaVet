// =============================================
// File: OlaVet.Domain/Interfaces/IVetAppointmentRepository.cs
// Specific repository for VetAppointment entity
// =============================================

using OlaVet.Domain.Entities;

using OlaVet.Domain.Common;
namespace OlaVet.Domain.Interfaces;

public interface IVetAppointmentRepository : IRepository<VetAppointment>
{
    /// <summary>
    /// Get appointment with all related data (pet, owner, vet)
    /// </summary>
    Task<VetAppointment?> GetWithDetailsAsync(int appointmentId);

    /// <summary>A page of appointments matching the filter, with pet, owner and vet.</summary>
    Task<PagedResult<VetAppointment>> GetPagedAsync(VetAppointmentFilter filter, int page, int pageSize, bool newestFirst,
        CancellationToken cancellationToken = default);

    /// <summary>All appointments matching the filter (soonest first), with pet, owner and vet.</summary>
    Task<IReadOnlyList<VetAppointment>> ListAsync(VetAppointmentFilter filter, CancellationToken cancellationToken = default);

    /// <summary>Whether the vet has had any appointment with this pet (i.e. it's their patient).</summary>
    Task<bool> HasTreatedPetAsync(int vetId, int petId, CancellationToken cancellationToken = default);
    
    /// <summary>
    /// Get appointments for a specific vet on a date
    /// </summary>
    Task<IEnumerable<VetAppointment>> GetByVetAndDateAsync(int vetId, DateTime date);
    
    /// <summary>
    /// Get appointments for a pet owner
    /// </summary>
    Task<IEnumerable<VetAppointment>> GetByOwnerIdAsync(int ownerId);
    
    /// <summary>
    /// Get upcoming appointments (next 7 days)
    /// </summary>
    Task<IEnumerable<VetAppointment>> GetUpcomingAsync(int days = 7);
    
    /// <summary>
    /// Get appointment history for a pet
    /// </summary>
    Task<IEnumerable<VetAppointment>> GetPetHistoryAsync(int petId);
    
    /// <summary>
    /// Check if time slot is available for vet
    /// </summary>
    Task<bool> IsTimeSlotAvailableAsync(int vetId, DateTime dateTime);
    
    
    /// <summary>
    /// Get appointments requiring follow-up
    /// </summary>
    Task<IEnumerable<VetAppointment>> GetRequiringFollowUpAsync();

    /// <summary>How many pending or confirmed appointments from <paramref name="fromUtc"/> on each vet has; vets with none are absent.</summary>
    Task<IReadOnlyDictionary<int, int>> CountUpcomingByVetAsync(DateTime fromUtc, CancellationToken cancellationToken = default);
}

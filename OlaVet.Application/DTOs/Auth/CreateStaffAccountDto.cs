// =============================================
// File: OlaVet.Application/DTOs/Auth/CreateStaffAccountDto.cs
// DTO for admin-only staff account creation
// =============================================

namespace OlaVet.Application.DTOs.Auth;

/// <summary>
/// Admin-only: creates a staff account (Vet, LabTechnician or StoreManager) linked to its profile.
/// Only pet owners can self-register; staff roles carry wider data access, so an admin creates them.
/// </summary>
public class CreateStaffAccountDto
{
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }

    /// <summary>"Vet", "LabTechnician" or "StoreManager".</summary>
    public string Role { get; set; } = string.Empty;

    /// <summary>
    /// The profile the account belongs to: VetId for a Vet, LabId for a LabTechnician, StoreId for a
    /// StoreManager. Create the vet/lab/store first, then the account.
    /// </summary>
    public int? EntityId { get; set; }
}

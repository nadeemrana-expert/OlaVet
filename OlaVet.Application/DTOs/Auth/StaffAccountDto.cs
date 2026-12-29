namespace OlaVet.Application.DTOs.Auth;

/// <summary>GET /staff: a vet, lab technician or store manager account.</summary>
public record StaffAccountDto
{
    public int UserId { get; init; }
    public string Email { get; init; } = string.Empty;
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string Role { get; init; } = string.Empty;

    /// <summary>The vet, lab or store the account belongs to.</summary>
    public int EntityId { get; init; }
    public string EntityName { get; init; } = string.Empty;

    /// <summary>False: the account can't sign in.</summary>
    public bool IsActive { get; init; }
    public DateTime? LastLoginDate { get; init; }

    /// <summary>
    /// Vets only: visits still pending or confirmed. Deactivating a vet stops new bookings but keeps these, already
    /// paid for, until someone cancels (and so refunds) them.
    /// </summary>
    public int UpcomingVisits { get; init; }
}

/// <summary>PATCH /staff/{id}</summary>
public record UpdateStaffAccountDto(bool IsActive);

// =============================================
// File: OlaVet.Domain/Interfaces/CareScope.cs
// Which pets and pet owners someone may see, as query predicates.
// =============================================

using System.Linq.Expressions;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;

namespace OlaVet.Domain.Interfaces;

/// <summary>
/// The pets and pet owners a user is connected to, and so may see (need to know):
/// <list type="bullet">
/// <item>a pet owner: themselves and their own pets;</item>
/// <item>a vet: the pets they have an appointment with, in any status, and those pets' owners;</item>
/// <item>a lab technician: the pets booked at their lab, and those pets' owners;</item>
/// <item>an admin: everyone.</item>
/// </list>
/// Anyone else, including a staff account that isn't linked to a vet or lab profile, sees no one.
/// The same "has an appointment with" rule decides which medical records a vet may read.
/// </summary>
public sealed record CareScope
{
    public static CareScope Everyone { get; } = new() { All = true };
    public static CareScope Nobody { get; } = new();

    public bool All { get; init; }
    public int? PetOwnerId { get; init; }
    public int? VetId { get; init; }
    public int? LabId { get; init; }

    /// <summary>The pets in this scope (active or not: callers add their own conditions).</summary>
    public Expression<Func<Pet, bool>> Pets
    {
        get
        {
            if (All)
            {
                return _ => true;
            }

            // Only the branches that apply, so the SQL has no dead conditions.
            Expression<Func<Pet, bool>> visible = _ => false;
            if (PetOwnerId is { } ownerId)
            {
                visible = visible.Or(p => p.PetOwnerId == ownerId);
            }

            if (VetId is { } vetId)
            {
                visible = visible.Or(p => p.VetAppointments.Any(a => a.VetId == vetId));
            }

            if (LabId is { } labId)
            {
                visible = visible.Or(p => p.LabAppointments.Any(a => a.LabId == labId));
            }

            return visible;
        }
    }

    /// <summary>The pet owners in this scope.</summary>
    public Expression<Func<PetOwner, bool>> Owners
    {
        get
        {
            if (All)
            {
                return _ => true;
            }

            Expression<Func<PetOwner, bool>> visible = _ => false;
            if (PetOwnerId is { } ownerId)
            {
                visible = visible.Or(o => o.PetOwnerId == ownerId);
            }

            if (VetId is { } vetId)
            {
                visible = visible.Or(o => o.VetAppointments.Any(a => a.VetId == vetId));
            }

            if (LabId is { } labId)
            {
                visible = visible.Or(o => o.LabAppointments.Any(a => a.LabId == labId));
            }

            return visible;
        }
    }
}

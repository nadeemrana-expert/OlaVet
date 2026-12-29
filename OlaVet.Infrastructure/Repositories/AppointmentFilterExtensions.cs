using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;
using OlaVet.Infrastructure.Data;

namespace OlaVet.Infrastructure.Repositories;

/// <summary>Turns appointment filters into SQL WHERE clauses (shared by the repositories and the dashboard queries).</summary>
internal static class AppointmentFilterExtensions
{
    public static IQueryable<VetAppointment> Apply(this IQueryable<VetAppointment> query, VetAppointmentFilter f)
    {
        if (f.PetOwnerId is { } ownerId) query = query.Where(a => a.PetOwnerId == ownerId);
        if (f.VetId is { } vetId) query = query.Where(a => a.VetId == vetId);
        if (f.PetId is { } petId) query = query.Where(a => a.PetId == petId);
        if (f.FromUtc is { } from) query = query.Where(a => a.AppointmentDateTime >= from);
        if (f.ToUtc is { } to) query = query.Where(a => a.AppointmentDateTime < to);
        if (f.Statuses is { } statuses) query = query.Where(a => statuses.Contains(a.Status));
        if (f.UpcomingFromUtc is { } upcoming)
        {
            query = query.Where(a => a.AppointmentDateTime >= upcoming &&
                (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed));
        }

        if (f.HistoryBeforeUtc is { } history)
        {
            query = query.Where(a => a.AppointmentDateTime < history ||
                (a.Status != AppointmentStatus.Pending && a.Status != AppointmentStatus.Confirmed));
        }

        if (!string.IsNullOrWhiteSpace(f.Search))
        {
            var term = f.Search.Trim().ToLower();
            query = query.Where(a => a.Pet.Name.ToLower().Contains(term) || a.PetOwner.OwnerName.ToLower().Contains(term) ||
                a.Vet.VetName.ToLower().Contains(term));
        }

        return query;
    }

    public static IQueryable<LabAppointment> Apply(this IQueryable<LabAppointment> query, LabAppointmentFilter f, OlaVetDbContext context)
    {
        if (f.PetOwnerId is { } ownerId) query = query.Where(a => a.PetOwnerId == ownerId);
        if (f.LabId is { } labId) query = query.Where(a => a.LabId == labId);
        if (f.PetId is { } petId) query = query.Where(a => a.PetId == petId);
        if (f.TreatedByVetId is { } vetId)
            query = query.Where(a => context.VetAppointments.Any(v => v.VetId == vetId && v.PetId == a.PetId));
        if (f.FromUtc is { } from) query = query.Where(a => a.AppointmentDateTime >= from);
        if (f.ToUtc is { } to) query = query.Where(a => a.AppointmentDateTime < to);
        if (f.Statuses is { } statuses) query = query.Where(a => statuses.Contains(a.Status));
        if (f.UpcomingFromUtc is { } upcoming)
        {
            query = query.Where(a => a.AppointmentDateTime >= upcoming &&
                (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed));
        }

        if (f.HistoryBeforeUtc is { } history)
        {
            query = query.Where(a => a.AppointmentDateTime < history ||
                (a.Status != AppointmentStatus.Pending && a.Status != AppointmentStatus.Confirmed));
        }

        if (!string.IsNullOrWhiteSpace(f.Search))
        {
            var term = f.Search.Trim().ToLower();
            query = query.Where(a => a.Pet.Name.ToLower().Contains(term) || a.PetOwner.OwnerName.ToLower().Contains(term) ||
                a.Lab.LabName.ToLower().Contains(term));
        }

        return query;
    }
}

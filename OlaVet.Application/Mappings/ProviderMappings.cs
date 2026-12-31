// =============================================
// File: OlaVet.Application/Mappings/ProviderMappings.cs
// Vets, labs and stores: the "providers" a pet owner books or buys from.
// =============================================

using OlaVet.Application.DTOs.Lab;
using OlaVet.Application.DTOs.Store;
using OlaVet.Application.DTOs.Vet;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Mappings;

public static class ProviderMappings
{
    private const string TimeFormat = "HH:mm";

    // ------------------------------------------------------------------ vets

    public static VetDto ToDto(this Vet vet, RatingSummary? rating, bool takesBookings, DateTime? nextAvailable = null) => new()
    {
        VetId = vet.VetId,
        VetName = vet.VetName,
        Specialization = vet.Specialization,
        ClinicLocation = vet.ClinicLocation,
        Fee = vet.Fee,
        ContactNumber = vet.ContactNumber,
        Email = vet.Email,
        YearsOfExperience = vet.YearsOfExperience,
        LicenseNumber = vet.LicenseNumber,
        IsActive = vet.IsActive,
        TakesBookings = takesBookings,
        AverageRating = rating?.AverageRating ?? 0,
        ReviewCount = rating?.ReviewCount ?? 0,
        NextAvailableAt = nextAvailable,
    };

    /// <summary><paramref name="dto"/> with what only the vet's own page shows.</summary>
    public static VetDetailsDto ToDetailsDto(this Vet vet, VetDto dto)
    {
        return new VetDetailsDto
        {
            VetId = dto.VetId, VetName = dto.VetName, Specialization = dto.Specialization,
            ClinicLocation = dto.ClinicLocation, Fee = dto.Fee, ContactNumber = dto.ContactNumber, Email = dto.Email,
            YearsOfExperience = dto.YearsOfExperience, LicenseNumber = dto.LicenseNumber, IsActive = dto.IsActive,
            TakesBookings = dto.TakesBookings, AverageRating = dto.AverageRating, ReviewCount = dto.ReviewCount,
            NextAvailableAt = dto.NextAvailableAt,
            Qualifications = vet.EducationQualifications
                .OrderByDescending(q => q.YearOfDegree)
                .Select(q => new QualificationDto { QualificationName = q.QualificationName, Institute = q.Institute, YearOfDegree = q.YearOfDegree })
                .ToList(),
            Services = vet.Services
                .OrderBy(s => s.ServiceType)
                .Select(s => new VetServiceDto { ServiceType = s.ServiceType, ServiceDescription = s.ServiceDescription, ServiceFee = s.ServiceFee })
                .ToList(),
            Availability = vet.Availabilities.ToDtos(),
        };
    }

    /// <summary>A vet's working windows, Monday first.</summary>
    public static IReadOnlyList<AvailabilityDto> ToDtos(this IEnumerable<VetAvailability> availability) => availability
        .Where(a => a.IsAvailable)
        .OrderBy(a => ((int)a.DayOfWeek + 6) % 7)
        .ThenBy(a => a.StartTime)
        .Select(a => new AvailabilityDto
        {
            DayOfWeek = a.DayOfWeek.ToString(),
            StartTime = a.StartTime.ToString(TimeFormat),
            EndTime = a.EndTime.ToString(TimeFormat),
            SlotDurationMinutes = a.SlotDurationMinutes,
        })
        .ToList();

    public static void Apply(this Vet vet, UpdateVetDto dto)
    {
        vet.VetName = dto.VetName.Trim();
        vet.Specialization = dto.Specialization;
        vet.ClinicLocation = dto.ClinicLocation;
        vet.Fee = dto.Fee;
        vet.ContactNumber = dto.ContactNumber.Trim();
        vet.Email = dto.Email;
        vet.YearsOfExperience = dto.YearsOfExperience;
        vet.LicenseNumber = dto.LicenseNumber;
    }

    // ------------------------------------------------------------------ labs

    public static LabDto ToDto(this Lab lab, RatingSummary? rating) => new()
    {
        LabId = lab.LabId,
        LabName = lab.LabName,
        LabAddress = lab.LabAddress,
        ContactNumber = lab.ContactNumber,
        Specialization = lab.Specialization,
        Discount = lab.Discount,
        WaitTime = lab.WaitTime,
        Experience = lab.Experience,
        IsActive = lab.IsActive,
        AverageRating = rating?.AverageRating ?? 0,
        ReviewCount = rating?.ReviewCount ?? 0,
    };

    public static void Apply(this Lab lab, SaveLabDto dto)
    {
        lab.LabName = dto.LabName.Trim();
        lab.Specialization = dto.Specialization.Trim();
        lab.LabAddress = dto.LabAddress.Trim();
        lab.ContactNumber = dto.ContactNumber.Trim();
        lab.Discount = dto.Discount;
    }

    // ------------------------------------------------------------------ stores

    public static StoreDto ToDto(this Store store, RatingSummary? rating) => new()
    {
        StoreId = store.StoreId,
        StoreName = store.StoreName,
        StoreAddress = store.StoreAddress,
        ContactNumber = store.ContactNumber,
        Since = store.Since,
        OpeningTime = store.OpeningTime?.ToString(TimeFormat),
        ClosingTime = store.ClosingTime?.ToString(TimeFormat),
        IsActive = store.IsActive,
        AverageRating = rating?.AverageRating ?? 0,
        ReviewCount = rating?.ReviewCount ?? 0,
    };

    public static void Apply(this Store store, SaveStoreDto dto)
    {
        store.StoreName = dto.StoreName.Trim();
        store.StoreAddress = dto.StoreAddress.Trim();
        store.ContactNumber = dto.ContactNumber.Trim();
        store.OpeningTime = dto.OpeningTime;
        store.ClosingTime = dto.ClosingTime;
    }

    public static StoreWithInventoryDto ToWithInventoryDto(this Store store, RatingSummary? rating)
    {
        var dto = store.ToDto(rating);
        return new StoreWithInventoryDto
        {
            StoreId = dto.StoreId, StoreName = dto.StoreName, StoreAddress = dto.StoreAddress,
            ContactNumber = dto.ContactNumber, Since = dto.Since, OpeningTime = dto.OpeningTime,
            ClosingTime = dto.ClosingTime, IsActive = dto.IsActive, AverageRating = dto.AverageRating,
            ReviewCount = dto.ReviewCount,
            Inventory = store.Inventories
                .Where(i => i.Medicine.IsActive)
                .OrderBy(i => i.Medicine.MedicineName)
                .Select(i => i.ToDto())
                .ToList(),
        };
    }

    /// <summary>Needs <see cref="Inventory.Medicine"/> loaded.</summary>
    public static InventoryItemDto ToDto(this Inventory i) => new()
    {
        InventoryId = i.InventoryId,
        MedicineId = i.MedicineId,
        MedicineName = i.Medicine.MedicineName,
        Mg = i.Medicine.MG,
        Price = i.SellingPrice,
        ListPrice = i.Medicine.Price,
        Quantity = i.Quantity,
        RequiresPrescription = i.Medicine.RequiresPrescription,
        LastRestocked = i.LastRestocked,
    };
}

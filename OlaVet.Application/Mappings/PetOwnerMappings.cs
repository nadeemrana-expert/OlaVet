// =============================================
// File: OlaVet.Application/Mappings/PetOwnerMappings.cs
// =============================================

using OlaVet.Application.DTOs.PetOwner;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Mappings;

public static class PetOwnerMappings
{
    public static PetOwnerDto ToDto(this PetOwner owner) => new()
    {
        PetOwnerId = owner.PetOwnerId,
        OwnerName = owner.OwnerName,
        Email = owner.Email,
        ContactNumber = owner.ContactNumber,
        HomeAddress = owner.HomeAddress,
        DateOfBirth = owner.DateOfBirth,
        Age = owner.Age,
        Gender = owner.Gender,
        Wallet = owner.Wallet,
        IsActive = owner.IsActive,
        CreatedDate = owner.CreatedDate,
    };

    public static PetOwnerWithPetsDto ToWithPetsDto(this PetOwner owner) => new()
    {
        PetOwnerId = owner.PetOwnerId,
        OwnerName = owner.OwnerName,
        Email = owner.Email,
        ContactNumber = owner.ContactNumber,
        HomeAddress = owner.HomeAddress,
        DateOfBirth = owner.DateOfBirth,
        Age = owner.Age,
        Gender = owner.Gender,
        Wallet = owner.Wallet,
        IsActive = owner.IsActive,
        CreatedDate = owner.CreatedDate,
        // Also filtered here, not only in the query: a filtered Include can't remove pets the DbContext
        // is already tracking, because EF's relationship fix-up adds them back to the collection.
        Pets = owner.Pets
            .Where(p => p.IsActive)
            .OrderBy(p => p.Name)
            .Select(p => new PetSummaryDto { PetId = p.PetId, Name = p.Name, Species = p.Species, Breed = p.Breed, Age = p.Age })
            .ToList(),
    };

    public static OwnerPaymentSummaryDto ToDto(this OwnerPaymentSummary summary) => new()
    {
        TotalVetPayments = summary.TotalVetPayments,
        TotalLabPayments = summary.TotalLabPayments,
        TotalStorePayments = summary.TotalStorePayments,
        GrandTotal = summary.GrandTotal,
        TotalTransactions = summary.VetPaymentCount + summary.LabPaymentCount + summary.StorePaymentCount,
    };

    public static void Apply(this PetOwner owner, UpdatePetOwnerDto dto)
    {
        owner.OwnerName = dto.OwnerName.Trim();
        owner.Email = dto.Email.Trim();
        owner.ContactNumber = dto.ContactNumber.Trim();
        owner.HomeAddress = dto.HomeAddress;
        owner.DateOfBirth = dto.DateOfBirth;
        owner.Gender = dto.Gender;
    }
}

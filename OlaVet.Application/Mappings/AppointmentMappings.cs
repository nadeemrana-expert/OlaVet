// =============================================
// File: OlaVet.Application/Mappings/AppointmentMappings.cs
// =============================================

using OlaVet.Application.DTOs.Appointment;
using OlaVet.Domain.Entities;

namespace OlaVet.Application.Mappings;

public static class AppointmentMappings
{
    public static VetAppointmentDto ToDto(this VetAppointment a) => new()
    {
        VetAppointmentId = a.VetAppointmentId,
        AppointmentDateTime = a.AppointmentDateTime,
        AppointmentType = a.AppointmentType.ToString(),
        Status = a.Status.ToString(),
        Reason = a.Reason,
        Notes = a.Notes,
        PetId = a.PetId,
        PetName = a.Pet?.Name ?? string.Empty,
        PetSpecies = a.Pet?.Species ?? string.Empty,
        PetColor = a.Pet?.Color,
        PetOwnerId = a.PetOwnerId,
        OwnerName = a.PetOwner?.OwnerName ?? string.Empty,
        VetId = a.VetId,
        VetName = a.Vet?.VetName ?? string.Empty,
        Location = a.Vet?.ClinicLocation,
        Fee = a.Vet?.Fee ?? 0,
        CreatedDate = a.CreatedDate,
        CompletedDate = a.CompletedDate,
        Payment = a.VetPayment?.ToDto(),
        Review = a.VetReview?.ToDto(),
    };

    public static LabAppointmentSummaryDto ToSummaryDto(this LabAppointment a) => new()
    {
        LabAppointmentId = a.LabAppointmentId,
        AppointmentDateTime = a.AppointmentDateTime,
        Status = a.Status.ToString(),
        Notes = a.Notes,
        PetId = a.PetId,
        PetName = a.Pet?.Name ?? string.Empty,
        PetSpecies = a.Pet?.Species ?? string.Empty,
        PetColor = a.Pet?.Color,
        PetOwnerId = a.PetOwnerId,
        OwnerName = a.PetOwner?.OwnerName ?? string.Empty,
        LabId = a.LabId,
        LabName = a.Lab?.LabName ?? string.Empty,
        Location = a.Lab?.LabAddress,
        Tests = a.TestDtos(),
        TotalFee = a.LabAppointmentTests.Sum(t => t.Fee),
    };

    public static LabAppointmentDto ToDto(this LabAppointment a)
    {
        return new LabAppointmentDto
        {
            LabAppointmentId = a.LabAppointmentId,
            AppointmentDateTime = a.AppointmentDateTime,
            Status = a.Status.ToString(),
            Notes = a.Notes,
            PetId = a.PetId,
            PetName = a.Pet?.Name ?? string.Empty,
            PetSpecies = a.Pet?.Species ?? string.Empty,
            PetColor = a.Pet?.Color,
            PetOwnerId = a.PetOwnerId,
            OwnerName = a.PetOwner?.OwnerName ?? string.Empty,
            LabId = a.LabId,
            LabName = a.Lab?.LabName ?? string.Empty,
            Location = a.Lab?.LabAddress,
            Tests = a.TestDtos(),
            TotalFee = a.LabAppointmentTests.Sum(t => t.Fee),
            CreatedDate = a.CreatedDate,
            CompletedDate = a.CompletedDate,
            Payment = a.LabPayment?.ToDto(),
            Review = a.LabReview?.ToDto(),
        };
    }

    private static List<LabAppointmentTestDto> TestDtos(this LabAppointment a) => a.LabAppointmentTests
        .OrderBy(t => t.LabAppointmentTestId)
        .Select(t => new LabAppointmentTestDto
        {
            LabAppointmentTestId = t.LabAppointmentTestId,
            LabTestId = t.LabTestId,
            TestName = t.LabTest?.LabTestName ?? string.Empty,
            Fee = t.Fee,
            TestResult = t.TestResult,
            ResultDate = t.ResultDate,
            ResultFile = t.ResultFile?.ToDto(),
        })
        .ToList();
}

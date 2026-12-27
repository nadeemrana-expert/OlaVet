// =============================================
// File: OlaVet.Application/Mappings/MappingProfile.cs
// AutoMapper profile for all entity-to-DTO mappings
// =============================================

using AutoMapper;
using OlaVet.Application.DTOs.Appointment;
using OlaVet.Domain.Entities;

using OlaVet.Domain.Enums;
namespace OlaVet.Application.Mappings;

/// <summary>
/// AutoMapper profile containing all entity-to-DTO mappings
/// </summary>
public class MappingProfile : Profile
{
    public MappingProfile()
    {
        // Pets, owners, vets, labs, stores, orders and reviews map by hand (see the *Mappings.cs files).
        // Appointment mappings below move to hand-written code next.

        // =============================================
        // APPOINTMENT MAPPINGS
        // =============================================

        CreateMap<VetAppointment, VetAppointmentDto>()
            .ForMember(dest => dest.PetName, opt => opt.MapFrom(src => src.Pet.Name))
            .ForMember(dest => dest.VetName, opt => opt.MapFrom(src => src.Vet.VetName))
            .ForMember(dest => dest.AppointmentType, opt => opt.MapFrom(src => src.AppointmentType.ToString()))
            .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToString()));

        CreateMap<VetAppointment, AppointmentSummaryDto>()
            .ForMember(dest => dest.AppointmentId, opt => opt.MapFrom(src => src.VetAppointmentId))
            .ForMember(dest => dest.AppointmentType, opt => opt.MapFrom(src => src.AppointmentType.ToString()))
            .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToString()))
            .ForMember(dest => dest.VetName, opt => opt.MapFrom(src => src.Vet.VetName));

        CreateMap<LabAppointment, LabAppointmentDto>()
            .ForMember(dest => dest.PetName, opt => opt.MapFrom(src => src.Pet.Name))
            .ForMember(dest => dest.LabName, opt => opt.MapFrom(src => src.Lab.LabName))
            .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToString()))
            .ForMember(dest => dest.Tests, opt => opt.MapFrom(src =>
                src.LabAppointmentTests.Select(lat => lat.LabTest)));

        CreateMap<LabTest, LabTestDto>();

        CreateMap<CreateVetAppointmentDto, VetAppointment>()
            .ForMember(dest => dest.Status, opt => opt.MapFrom(_ => AppointmentStatus.Pending))
            .ForMember(dest => dest.CreatedDate, opt => opt.MapFrom(_ => DateTime.UtcNow));

        CreateMap<CreateLabAppointmentDto, LabAppointment>()
            .ForMember(dest => dest.Status, opt => opt.MapFrom(_ => AppointmentStatus.Pending))
            .ForMember(dest => dest.CreatedDate, opt => opt.MapFrom(_ => DateTime.UtcNow));
    }
}

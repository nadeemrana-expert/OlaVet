// =============================================
// File: OlaVet.Application/DependencyInjection.cs
// Extension method to register Application layer services
// =============================================

using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using OlaVet.Application.Services.Implementations;
using OlaVet.Application.Services.Interfaces;

namespace OlaVet.Application;

/// <summary>
/// Extension methods for registering Application layer services
/// </summary>
public static class DependencyInjection
{
    /// <summary>
    /// Add all Application layer services to the DI container
    /// </summary>
    public static IServiceCollection AddApplicationServices(this IServiceCollection services)
    {
        // Register FluentValidation validators
        services.AddValidatorsFromAssembly(typeof(DependencyInjection).Assembly);
        
        // Register Services
        services.AddScoped<IPetOwnerService, PetOwnerService>();
        services.AddScoped<IVetService, VetService>();
        services.AddScoped<IPetService, PetService>();
        services.AddScoped<IVetAppointmentService, VetAppointmentService>();
        services.AddScoped<ILabAppointmentService, LabAppointmentService>();
        services.AddScoped<IOrderService, OrderService>();
        services.AddScoped<ILabService, LabService>();
        services.AddScoped<IStoreService, StoreService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IReviewService, ReviewService>();
        services.AddScoped<IMedicalRecordService, MedicalRecordService>();
        services.AddScoped<IFileIntake, FileIntake>();
        
        // Register Auth Services
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IStaffService, StaffService>();
        services.AddScoped<ICatalogueService, CatalogueService>();
        
        return services;
    }
}

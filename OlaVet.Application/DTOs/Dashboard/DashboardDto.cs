// =============================================
// File: OlaVet.Application/DTOs/Dashboard/DashboardDto.cs
// Dashboard read models. "Today" and the trailing periods are the clinic's local days.
// =============================================

using System.Text.Json.Serialization;

namespace OlaVet.Application.DTOs.Dashboard;

/// <summary>
/// The caller's headline numbers; the fields depend on <see cref="Role"/>. Serialized as the concrete type
/// (no type discriminator), so the JSON is a flat object per role.
/// </summary>
[JsonDerivedType(typeof(AdminStatsDto))]
[JsonDerivedType(typeof(PetOwnerStatsDto))]
[JsonDerivedType(typeof(VetStatsDto))]
[JsonDerivedType(typeof(LabTechnicianStatsDto))]
[JsonDerivedType(typeof(StoreManagerStatsDto))]
public abstract record DashboardStatsDto(string Role);

public record AdminStatsDto(
    int PetOwners, int Vets, int Pets, int Labs, int Stores,
    int VetAppointments, int LabAppointments, int MedicineOrders, int Medicines) : DashboardStatsDto("Admin");

/// <param name="UpcomingAppointments">Pending or confirmed vet and lab appointments from now on.</param>
public record PetOwnerStatsDto(
    int Pets, int VetAppointments, int LabAppointments, int MedicineOrders,
    int UpcomingAppointments, decimal WalletBalance) : DashboardStatsDto("PetOwner");

/// <param name="TodayAppointments">Those that take place: not cancelled or rejected.</param>
/// <param name="WeekAppointments">The last 7 local days, today included; again without what was called off.</param>
/// <param name="TotalPatients">Distinct pets the vet has had appointments with.</param>
public record VetStatsDto(
    int TodayAppointments, int WeekAppointments, int VetAppointments, int TotalPatients) : DashboardStatsDto("Vet");

/// <param name="PendingTests">Booked tests of the lab still waiting for a result.</param>
/// <param name="CompletedTests">Tests of the lab with a result.</param>
public record LabTechnicianStatsDto(int LabAppointments, int PendingTests, int CompletedTests) : DashboardStatsDto("LabTechnician");

/// <param name="Medicines">Medicines the store has in stock.</param>
public record StoreManagerStatsDto(int MedicineOrders, int PendingOrders, int Medicines) : DashboardStatsDto("StoreManager");

/// <summary>
/// Appointment counts. Today, ThisWeek and ThisMonth (the last 7 / 30 local days, today included) leave out what was
/// cancelled or rejected: nobody comes to those. Scheduled is Pending or Confirmed; together with the other four
/// statuses it adds up to every appointment.
/// </summary>
public record AppointmentCountsDto(
    int Today, int ThisWeek, int ThisMonth, int Completed, int Scheduled, int Cancelled, int Rejected, int NoShow);

public record AppointmentStatsDto(AppointmentCountsDto VetAppointments, AppointmentCountsDto LabAppointments);

public record PeriodDto(DateOnly StartDate, DateOnly EndDate);

public record PaymentStatsDto(
    PeriodDto Period, decimal TotalRevenue, decimal VetRevenue, decimal LabRevenue, decimal StoreRevenue,
    int TotalTransactions, decimal AverageTransactionAmount);

/// <summary>Revenue of one local day; every day of the range is present, zero when nothing was paid.</summary>
public record RevenueDayDto(DateOnly Date, decimal VetRevenue, decimal LabRevenue, decimal StoreRevenue)
{
    public decimal TotalRevenue => VetRevenue + LabRevenue + StoreRevenue;
}

public record RecentReviewDto(
    string ReviewType, int ReviewId, int EntityId, string EntityName, int Rating, string? Comments,
    DateTime ReviewDateTime, string OwnerName);

public record TopVetDto(int VetId, string VetName, string? Specialization);
public record TopLabDto(int LabId, string LabName, string? Specialization);
public record TopStoreDto(int StoreId, string StoreName, string? StoreAddress);
public record TopPerformersDto(IReadOnlyList<TopVetDto> TopVets, IReadOnlyList<TopLabDto> TopLabs, IReadOnlyList<TopStoreDto> TopStores);

public record SpeciesCountDto(string Species, int Count);

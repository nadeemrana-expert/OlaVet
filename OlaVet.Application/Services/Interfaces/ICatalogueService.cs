using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Catalogue;
using OlaVet.Domain.Common;

namespace OlaVet.Application.Services.Interfaces;

/// <summary>
/// The shared catalogue every pharmacy and lab chooses from, kept by admins. Items are retired, never deleted:
/// past orders, bookings and results refer to them. Price changes reach every pharmacy and lab that hasn't set
/// its own, and never touch orders or bookings already placed.
/// </summary>
public interface ICatalogueService
{
    Task<Result<PagedResult<MedicineDto>>> GetMedicinesAsync(int page, int pageSize, string? search, bool includeRetired, CancellationToken ct = default);
    Task<Result<MedicineDto>> GetMedicineAsync(int id, CancellationToken ct = default);
    Task<Result<IReadOnlyList<MedicineTypeDto>>> GetMedicineTypesAsync(CancellationToken ct = default);
    Task<Result<MedicineDto>> CreateMedicineAsync(SaveMedicineDto dto, CancellationToken ct = default);
    Task<Result<MedicineDto>> UpdateMedicineAsync(int id, SaveMedicineDto dto, CancellationToken ct = default);

    Task<Result<PagedResult<CatalogueTestDto>>> GetLabTestsAsync(int page, int pageSize, string? search, bool includeRetired, CancellationToken ct = default);
    Task<Result<CatalogueTestDto>> GetLabTestAsync(int id, CancellationToken ct = default);
    Task<Result<CatalogueTestDto>> CreateLabTestAsync(SaveLabTestDto dto, CancellationToken ct = default);
    Task<Result<CatalogueTestDto>> UpdateLabTestAsync(int id, SaveLabTestDto dto, CancellationToken ct = default);
}

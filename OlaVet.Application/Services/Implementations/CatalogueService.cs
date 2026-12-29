using System.Linq.Expressions;
using Microsoft.Extensions.Logging;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Catalogue;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Entities.Lookups;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class CatalogueService(IUnitOfWork unitOfWork, ILogger<CatalogueService> logger) : ICatalogueService
{
    // ------------------------------------------------------------------ medicines

    public async Task<Result<PagedResult<MedicineDto>>> GetMedicinesAsync(int page, int pageSize, string? search, bool includeRetired,
        CancellationToken ct = default)
    {
        Expression<Func<Medicine, bool>> filter = m => includeRetired || m.IsActive;
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            filter = filter.And(m => m.MedicineName.ToLower().Contains(term) ||
                                     (m.Manufacturer != null && m.Manufacturer.ToLower().Contains(term)));
        }

        var paged = await unitOfWork.Medicines.GetPagedAsync(page, pageSize, filter, m => m.MedicineName, cancellationToken: ct);
        var types = await TypesAsync(ct);
        return new PagedResult<MedicineDto>(paged.Items.Select(m => ToDto(m, types)).ToList(), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<MedicineDto>> GetMedicineAsync(int id, CancellationToken ct = default) =>
        await unitOfWork.Medicines.GetByIdAsync(id, ct) is { } medicine
            ? ToDto(medicine, await TypesAsync(ct))
            : Result<MedicineDto>.NotFound($"Medicine with ID {id} not found");

    public async Task<Result<IReadOnlyList<MedicineTypeDto>>> GetMedicineTypesAsync(CancellationToken ct = default) =>
        Result<IReadOnlyList<MedicineTypeDto>>.Success((await unitOfWork.MedicineTypes.GetAllAsync(ct))
            .OrderBy(t => t.MedicineTypeId).Select(t => new MedicineTypeDto(t.MedicineTypeId, t.TypeName)).ToList());

    public Task<Result<MedicineDto>> CreateMedicineAsync(SaveMedicineDto dto, CancellationToken ct = default) =>
        SaveMedicineAsync(new Medicine(), dto, ct);

    public async Task<Result<MedicineDto>> UpdateMedicineAsync(int id, SaveMedicineDto dto, CancellationToken ct = default) =>
        await unitOfWork.Medicines.GetByIdAsync(id, ct) is { } medicine
            ? await SaveMedicineAsync(medicine, dto, ct)
            : Result<MedicineDto>.NotFound($"Medicine with ID {id} not found");

    private async Task<Result<MedicineDto>> SaveMedicineAsync(Medicine medicine, SaveMedicineDto dto, CancellationToken ct)
    {
        var types = await TypesAsync(ct);
        if (dto.MedicineTypeId is { } typeId && !types.ContainsKey(typeId))
        {
            return Result<MedicineDto>.Failure($"Medicine type with ID {typeId} not found", ErrorType.Validation);
        }

        // The same name in another strength is another medicine. Checked when the name or strength is new, so an
        // older duplicate can still have its price corrected.
        var name = dto.MedicineName.Trim();
        var isNew = medicine.MedicineId == 0;
        var renamed = isNew || medicine.MG != dto.Mg || !string.Equals(medicine.MedicineName, name, StringComparison.OrdinalIgnoreCase);
        if (renamed && await unitOfWork.Medicines.AnyAsync(
                m => m.MedicineId != medicine.MedicineId && m.MG == dto.Mg && m.MedicineName.ToLower() == name.ToLower(), ct))
        {
            return Result<MedicineDto>.Conflict(
                $"{name}{(dto.Mg is { } mg ? $" {mg} mg" : "")} is already in the catalogue. If it was retired, restore it instead.");
        }

        medicine.MedicineName = name;
        medicine.MG = dto.Mg;
        medicine.Price = dto.Price;
        medicine.MedicineTypeId = dto.MedicineTypeId;
        medicine.Manufacturer = Trimmed(dto.Manufacturer);
        medicine.Description = Trimmed(dto.Description);
        medicine.RequiresPrescription = dto.RequiresPrescription;
        medicine.IsActive = dto.IsActive;
        if (isNew)
        {
            await unitOfWork.Medicines.AddAsync(medicine, ct);
        }

        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Medicine {MedicineId} {Change}: {Price}, active {IsActive}", medicine.MedicineId, isNew ? "added" : "updated", medicine.Price, medicine.IsActive);
        return ToDto(medicine, types);
    }

    // ------------------------------------------------------------------ lab tests

    public async Task<Result<PagedResult<CatalogueTestDto>>> GetLabTestsAsync(int page, int pageSize, string? search, bool includeRetired,
        CancellationToken ct = default)
    {
        Expression<Func<LabTest, bool>> filter = t => includeRetired || t.IsActive;
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            filter = filter.And(t => t.LabTestName.ToLower().Contains(term) ||
                                     (t.LabTestType != null && t.LabTestType.ToLower().Contains(term)));
        }

        var paged = await unitOfWork.LabTests.GetPagedAsync(page, pageSize, filter, t => t.LabTestName, cancellationToken: ct);
        return new PagedResult<CatalogueTestDto>(paged.Items.Select(ToDto).ToList(), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<CatalogueTestDto>> GetLabTestAsync(int id, CancellationToken ct = default) =>
        await unitOfWork.LabTests.GetByIdAsync(id, ct) is { } test
            ? ToDto(test)
            : Result<CatalogueTestDto>.NotFound($"Lab test with ID {id} not found");

    public Task<Result<CatalogueTestDto>> CreateLabTestAsync(SaveLabTestDto dto, CancellationToken ct = default) =>
        SaveLabTestAsync(new LabTest(), dto, ct);

    public async Task<Result<CatalogueTestDto>> UpdateLabTestAsync(int id, SaveLabTestDto dto, CancellationToken ct = default) =>
        await unitOfWork.LabTests.GetByIdAsync(id, ct) is { } test
            ? await SaveLabTestAsync(test, dto, ct)
            : Result<CatalogueTestDto>.NotFound($"Lab test with ID {id} not found");

    private async Task<Result<CatalogueTestDto>> SaveLabTestAsync(LabTest test, SaveLabTestDto dto, CancellationToken ct)
    {
        var name = dto.LabTestName.Trim();
        var isNew = test.LabTestId == 0;
        var renamed = isNew || !string.Equals(test.LabTestName, name, StringComparison.OrdinalIgnoreCase);
        if (renamed && await unitOfWork.LabTests.AnyAsync(t => t.LabTestId != test.LabTestId && t.LabTestName.ToLower() == name.ToLower(), ct))
        {
            return Result<CatalogueTestDto>.Conflict($"{name} is already in the catalogue. If it was retired, restore it instead.");
        }

        test.LabTestName = name;
        test.LabTestType = Trimmed(dto.LabTestType);
        test.LabTestDescription = Trimmed(dto.LabTestDescription);
        test.TestFee = dto.TestFee;
        test.TurnaroundTimeHours = dto.TurnaroundTimeHours;
        test.IsActive = dto.IsActive;
        if (isNew)
        {
            await unitOfWork.LabTests.AddAsync(test, ct);
        }

        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Lab test {LabTestId} {Change}: {Fee}, active {IsActive}", test.LabTestId, isNew ? "added" : "updated", test.TestFee, test.IsActive);
        return ToDto(test);
    }

    // ------------------------------------------------------------------ helpers

    private async Task<Dictionary<int, string>> TypesAsync(CancellationToken ct) =>
        (await unitOfWork.MedicineTypes.GetAllAsync(ct)).ToDictionary(t => t.MedicineTypeId, t => t.TypeName);

    private static MedicineDto ToDto(Medicine m, Dictionary<int, string> types) => new()
    {
        MedicineId = m.MedicineId,
        MedicineName = m.MedicineName,
        Mg = m.MG,
        Price = m.Price,
        MedicineTypeId = m.MedicineTypeId,
        MedicineType = m.MedicineTypeId is { } id ? types.GetValueOrDefault(id) : null,
        Manufacturer = m.Manufacturer,
        Description = m.Description,
        RequiresPrescription = m.RequiresPrescription,
        IsActive = m.IsActive,
    };

    private static CatalogueTestDto ToDto(LabTest t) => new()
    {
        LabTestId = t.LabTestId,
        LabTestName = t.LabTestName,
        LabTestType = t.LabTestType,
        LabTestDescription = t.LabTestDescription,
        TestFee = t.TestFee,
        TurnaroundTimeHours = t.TurnaroundTimeHours,
        IsActive = t.IsActive,
    };

    private static string? Trimmed(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

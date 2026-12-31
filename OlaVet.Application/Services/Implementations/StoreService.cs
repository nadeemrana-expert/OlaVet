using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.DTOs.Store;
using OlaVet.Application.Mappings;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class StoreService(
    IUnitOfWork unitOfWork, ICurrentUser currentUser, IOptions<ClinicSettings> clinic, TimeProvider clock, ILogger<StoreService> logger)
    : IStoreService
{
    public async Task<Result<PagedResult<StoreDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default)
    {
        var paged = await unitOfWork.Stores.GetPagedAsync(page, pageSize,
            currentUser.IsAdmin() ? null : s => s.IsActive, s => s.StoreName, cancellationToken: ct);
        return new PagedResult<StoreDto>(await WithRatings(paged.Items), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<IReadOnlyList<StoreDto>>> GetAllAsync(CancellationToken ct = default) =>
        Result<IReadOnlyList<StoreDto>>.Success(await WithRatings((await unitOfWork.Stores.FindAsync(s => s.IsActive, ct)).OrderBy(s => s.StoreName)));

    public async Task<Result<StoreDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var store = await unitOfWork.Stores.GetByIdAsync(id, ct);
        return store is null ? NotFound<StoreDto>(id) : await OneAsync(store, ct); // closed ones too: past orders link here
    }

    public async Task<Result<StoreDto>> CreateAsync(SaveStoreDto dto, CancellationToken ct = default)
    {
        if (await NumberTakenAsync(dto.ContactNumber, exceptStoreId: null, ct))
        {
            return Result<StoreDto>.Conflict("Another pharmacy has this phone number already.");
        }

        var store = new Store();
        store.Apply(dto);
        await unitOfWork.Stores.AddAsync(store, ct);
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Store {StoreId} created", store.StoreId);
        return store.ToDto(rating: null);
    }

    public async Task<Result<StoreDto>> UpdateAsync(int id, SaveStoreDto dto, CancellationToken ct = default)
    {
        // Its own staff hold StoresUpdate too, for what they stock and charge.
        if (!currentUser.IsAdmin())
        {
            return Result<StoreDto>.Forbidden("Only an administrator can change a pharmacy's details.");
        }

        var store = await unitOfWork.Stores.GetByIdAsync(id, ct);
        if (store is null)
        {
            return NotFound<StoreDto>(id);
        }

        if (await NumberTakenAsync(dto.ContactNumber, exceptStoreId: id, ct))
        {
            return Result<StoreDto>.Conflict("Another pharmacy has this phone number already.");
        }

        store.Apply(dto);
        await unitOfWork.SaveChangesAsync(ct);
        return await OneAsync(store, ct);
    }

    public async Task<Result<StoreDto>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default)
    {
        if (!currentUser.IsAdmin())
        {
            return Result<StoreDto>.Forbidden("Only an administrator can close or reopen a pharmacy.");
        }

        var store = await unitOfWork.Stores.GetByIdAsync(id, ct);
        if (store is null)
        {
            return NotFound<StoreDto>(id);
        }

        if (store.IsActive != isActive)
        {
            store.IsActive = isActive;
            await unitOfWork.SaveChangesAsync(ct);
            logger.LogInformation("Store {StoreId} {Change} by user {UserId}", id, isActive ? "reopened" : "closed", currentUser.UserId);
        }

        return await OneAsync(store, ct);
    }

    private async Task<StoreDto> OneAsync(Store store, CancellationToken ct) =>
        (await WithRatings([store]))[0] with { OpenOrders = await OpenOrdersAsync(store.StoreId, ct) };

    /// <summary>Null for anyone but an admin.</summary>
    private async Task<int?> OpenOrdersAsync(int id, CancellationToken ct) => currentUser.IsAdmin()
        ? await unitOfWork.MedicineOrders.CountAsync(o => o.StoreId == id && OrderService.Open.Contains(o.Status), ct)
        : null;

    /// <summary>The database refuses it as well, but can't say what is taken.</summary>
    private async Task<bool> NumberTakenAsync(string number, int? exceptStoreId, CancellationToken ct)
    {
        var trimmed = number.Trim();
        return await unitOfWork.Stores.AnyAsync(x => x.ContactNumber == trimmed && x.StoreId != exceptStoreId, ct);
    }

    public async Task<Result<StoreWithInventoryDto>> GetWithInventoryAsync(int id, CancellationToken ct = default)
    {
        var store = await unitOfWork.Stores.GetWithInventoryAsync(id);
        if (store is null)
        {
            return NotFound<StoreWithInventoryDto>(id);
        }

        var ratings = await unitOfWork.Reviews.GetRatingSummariesAsync(ReviewTarget.Store, [id]);
        return store.ToWithInventoryDto(ratings.GetValueOrDefault(id)) with { OpenOrders = await OpenOrdersAsync(id, ct) };
    }

    public async Task<Result<IReadOnlyList<StoreDto>>> GetTopRatedAsync(int count, CancellationToken ct = default) =>
        Result<IReadOnlyList<StoreDto>>.Success(await WithRatings(await unitOfWork.Stores.GetTopRatedAsync(Math.Clamp(count, 1, 50))));

    public async Task<Result<IReadOnlyList<StoreDto>>> SearchAsync(string term, CancellationToken ct = default) =>
        string.IsNullOrWhiteSpace(term)
            ? Result<IReadOnlyList<StoreDto>>.Failure("Search term is required", ErrorType.Validation)
            : Result<IReadOnlyList<StoreDto>>.Success(await WithRatings(await unitOfWork.Stores.SearchAsync(term.Trim(), includeClosed: currentUser.IsAdmin())));

    public async Task<Result<IReadOnlyList<StoreDto>>> GetWithMedicineAsync(int medicineId, CancellationToken ct = default) =>
        Result<IReadOnlyList<StoreDto>>.Success(await WithRatings(await unitOfWork.Stores.GetStoresWithMedicineAsync(medicineId)));

    public async Task<Result<IReadOnlyList<StoreDto>>> GetOpenNowAsync(CancellationToken ct = default)
    {
        // Opening hours are local wall-clock times; comparing them with UTC was off by the clinic's UTC offset.
        var localNow = TimeZoneInfo.ConvertTime(clock.GetUtcNow(), clinic.Value.TimeZoneInfo);
        var open = await unitOfWork.Stores.GetOpenStoresAsync(TimeOnly.FromDateTime(localNow.DateTime));
        return Result<IReadOnlyList<StoreDto>>.Success(await WithRatings(open));
    }

    public async Task<Result<IReadOnlyList<ReviewDto>>> GetReviewsAsync(int id, CancellationToken ct = default) =>
        Result<IReadOnlyList<ReviewDto>>.Success((await unitOfWork.Reviews.GetStoreReviewsAsync(id)).Select(r => r.ToDto()).ToList());

    public async Task<Result<IReadOnlyList<MedicineOptionDto>>> GetMedicinesToAddAsync(int id, string? search, CancellationToken ct = default)
    {
        if (await CheckManagesAsync(id, ct) is { } denied)
        {
            return denied.As<IReadOnlyList<MedicineOptionDto>>();
        }

        var medicines = await unitOfWork.Stores.GetMedicinesNotStockedAsync(id, search, count: 20, ct);
        return Result<IReadOnlyList<MedicineOptionDto>>.Success(medicines
            .Select(m => new MedicineOptionDto(m.MedicineId, m.MedicineName, m.MG, m.Manufacturer, m.Price, m.RequiresPrescription))
            .ToList());
    }

    public async Task<Result<InventoryItemDto>> UpdateInventoryAsync(int id, int medicineId, UpdateInventoryDto dto, CancellationToken ct = default)
    {
        if (await CheckManagesAsync(id, ct) is { } denied)
        {
            return denied.As<InventoryItemDto>();
        }

        var item = (await unitOfWork.Stores.GetInventoryAsync(id, [medicineId])).SingleOrDefault();
        var medicine = item?.Medicine ?? await unitOfWork.Medicines.GetByIdAsync(medicineId, ct);
        if (medicine is not { IsActive: true })
        {
            return Result<InventoryItemDto>.NotFound($"Medicine with ID {medicineId} not found");
        }

        // Orders take stock while the manager has the page open: writing their number over the current one would
        // bring sold units back. (An order at this very moment is caught by the row version, also a 409.)
        if (item?.Quantity != dto.ExpectedQuantity)
        {
            return Result<InventoryItemDto>.Conflict(item is null
                ? $"{medicine.MedicineName} is no longer in your stock list. Reload and try again."
                : $"The stock of {medicine.MedicineName} is now {item.Quantity}. Check it and save again.");
        }

        if (item is null)
        {
            // Through the tracked store, so the new row belongs to it.
            var store = (await unitOfWork.Stores.GetByIdAsync(id, ct))!;
            item = new Inventory { StoreId = id, MedicineId = medicineId, Medicine = medicine };
            store.Inventories.Add(item);
        }

        if (dto.Quantity > item.Quantity)
        {
            item.LastRestocked = clock.GetUtcNow().UtcDateTime;
        }

        item.Quantity = dto.Quantity;
        // The list price typed in as the store's own means "follow the catalogue".
        item.Price = dto.Price == medicine.Price ? null : dto.Price;
        await unitOfWork.SaveChangesAsync(ct);
        logger.LogInformation("Store {StoreId}: medicine {MedicineId} set to {Quantity} at {Price} by user {UserId}",
            id, medicineId, item.Quantity, item.SellingPrice, currentUser.UserId);
        return item.ToDto();
    }

    /// <summary>Null when the store exists and the user runs it: its manager, or an admin.</summary>
    private async Task<Result<StoreDto>?> CheckManagesAsync(int id, CancellationToken ct)
    {
        if (await unitOfWork.Stores.GetByIdAsync(id, ct) is null)
        {
            return NotFound<StoreDto>(id);
        }

        var manages = currentUser.IsAdmin() || (currentUser.IsInRole(RoleNames.StoreManager) && currentUser.StoreId == id);
        return manages ? null : Result<StoreDto>.Forbidden("Only this pharmacy's manager can change its stock.");
    }

    private async Task<IReadOnlyList<StoreDto>> WithRatings(IEnumerable<Store> stores)
    {
        var list = stores.ToList();
        var ratings = await unitOfWork.Reviews.GetRatingSummariesAsync(ReviewTarget.Store, list.Select(s => s.StoreId).ToList());
        return list.Select(s => s.ToDto(ratings.GetValueOrDefault(s.StoreId))).ToList();
    }

    private static Result<T> NotFound<T>(int id) => Result<T>.NotFound($"Store with ID {id} not found");
}

using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.DTOs.Store;
using OlaVet.Application.Mappings;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Common;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

public class StoreService(IUnitOfWork unitOfWork, IOptions<ClinicSettings> clinic, TimeProvider clock) : IStoreService
{
    public async Task<Result<PagedResult<StoreDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default)
    {
        var paged = await unitOfWork.Stores.GetPagedAsync(page, pageSize, s => s.IsActive, s => s.StoreName, cancellationToken: ct);
        return new PagedResult<StoreDto>(await WithRatings(paged.Items), paged.TotalCount, paged.Page, paged.PageSize);
    }

    public async Task<Result<IReadOnlyList<StoreDto>>> GetAllAsync(CancellationToken ct = default) =>
        Result<IReadOnlyList<StoreDto>>.Success(await WithRatings((await unitOfWork.Stores.FindAsync(s => s.IsActive, ct)).OrderBy(s => s.StoreName)));

    public async Task<Result<StoreDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var store = await unitOfWork.Stores.GetByIdAsync(id, ct);
        return store is { IsActive: true } ? (await WithRatings([store]))[0] : NotFound<StoreDto>(id);
    }

    public async Task<Result<StoreWithInventoryDto>> GetWithInventoryAsync(int id, CancellationToken ct = default)
    {
        var store = await unitOfWork.Stores.GetWithInventoryAsync(id);
        if (store is not { IsActive: true })
        {
            return NotFound<StoreWithInventoryDto>(id);
        }

        var ratings = await unitOfWork.Reviews.GetRatingSummariesAsync(ReviewTarget.Store, [id]);
        return store.ToWithInventoryDto(ratings.GetValueOrDefault(id));
    }

    public async Task<Result<IReadOnlyList<StoreDto>>> GetTopRatedAsync(int count, CancellationToken ct = default) =>
        Result<IReadOnlyList<StoreDto>>.Success(await WithRatings(await unitOfWork.Stores.GetTopRatedAsync(Math.Clamp(count, 1, 50))));

    public async Task<Result<IReadOnlyList<StoreDto>>> SearchAsync(string term, CancellationToken ct = default) =>
        string.IsNullOrWhiteSpace(term)
            ? Result<IReadOnlyList<StoreDto>>.Failure("Search term is required", ErrorType.Validation)
            : Result<IReadOnlyList<StoreDto>>.Success(await WithRatings(await unitOfWork.Stores.SearchAsync(term.Trim())));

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

    private async Task<IReadOnlyList<StoreDto>> WithRatings(IEnumerable<Store> stores)
    {
        var list = stores.ToList();
        var ratings = await unitOfWork.Reviews.GetRatingSummariesAsync(ReviewTarget.Store, list.Select(s => s.StoreId).ToList());
        return list.Select(s => s.ToDto(ratings.GetValueOrDefault(s.StoreId))).ToList();
    }

    private static Result<T> NotFound<T>(int id) => Result<T>.NotFound($"Store with ID {id} not found");
}

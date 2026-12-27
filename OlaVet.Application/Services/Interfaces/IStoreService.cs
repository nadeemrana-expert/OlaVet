using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Review;
using OlaVet.Application.DTOs.Store;
using OlaVet.Domain.Common;

namespace OlaVet.Application.Services.Interfaces;

public interface IStoreService
{
    Task<Result<PagedResult<StoreDto>>> GetPagedAsync(int page, int pageSize, CancellationToken ct = default);
    Task<Result<IReadOnlyList<StoreDto>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<StoreDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<StoreWithInventoryDto>> GetWithInventoryAsync(int id, CancellationToken ct = default);
    Task<Result<IReadOnlyList<StoreDto>>> GetTopRatedAsync(int count, CancellationToken ct = default);
    Task<Result<IReadOnlyList<StoreDto>>> SearchAsync(string term, CancellationToken ct = default);
    Task<Result<IReadOnlyList<StoreDto>>> GetWithMedicineAsync(int medicineId, CancellationToken ct = default);

    /// <summary>Stores open right now, by their opening hours in the clinic's time zone.</summary>
    Task<Result<IReadOnlyList<StoreDto>>> GetOpenNowAsync(CancellationToken ct = default);

    Task<Result<IReadOnlyList<ReviewDto>>> GetReviewsAsync(int id, CancellationToken ct = default);
}

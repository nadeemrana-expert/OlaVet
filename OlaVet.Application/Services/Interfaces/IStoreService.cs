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

    /// <summary>A new pharmacy starts with empty shelves.</summary>
    Task<Result<StoreDto>> CreateAsync(SaveStoreDto dto, CancellationToken ct = default);

    /// <summary>Admins only.</summary>
    Task<Result<StoreDto>> UpdateAsync(int id, SaveStoreDto dto, CancellationToken ct = default);

    /// <summary>
    /// Closes or reopens it (admins only). A closed pharmacy takes no new orders and only admins find it in lists; its
    /// page, its staff's work and the orders already paid for stay.
    /// </summary>
    Task<Result<StoreDto>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default);

    Task<Result<StoreWithInventoryDto>> GetWithInventoryAsync(int id, CancellationToken ct = default);
    Task<Result<IReadOnlyList<StoreDto>>> GetTopRatedAsync(int count, CancellationToken ct = default);
    Task<Result<IReadOnlyList<StoreDto>>> SearchAsync(string term, CancellationToken ct = default);
    Task<Result<IReadOnlyList<StoreDto>>> GetWithMedicineAsync(int medicineId, CancellationToken ct = default);

    /// <summary>Stores open right now, by their opening hours in the clinic's time zone.</summary>
    Task<Result<IReadOnlyList<StoreDto>>> GetOpenNowAsync(CancellationToken ct = default);

    /// <summary>Medicines this store could add to its stock (its manager or an admin).</summary>
    Task<Result<IReadOnlyList<MedicineOptionDto>>> GetMedicinesToAddAsync(int id, string? search, CancellationToken ct = default);

    /// <summary>Sets the stock and price of one medicine, adding it if it's new to the store (its manager or an admin).</summary>
    Task<Result<InventoryItemDto>> UpdateInventoryAsync(int id, int medicineId, UpdateInventoryDto dto, CancellationToken ct = default);

    Task<Result<IReadOnlyList<ReviewDto>>> GetReviewsAsync(int id, CancellationToken ct = default);
}

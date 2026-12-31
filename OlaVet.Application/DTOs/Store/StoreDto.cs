// =============================================
// File: OlaVet.Application/DTOs/Store/StoreDto.cs
// =============================================

namespace OlaVet.Application.DTOs.Store;

public record StoreDto
{
    public int StoreId { get; init; }
    public string StoreName { get; init; } = string.Empty;
    public string? StoreAddress { get; init; }
    public string ContactNumber { get; init; } = string.Empty;
    public DateOnly? Since { get; init; }

    /// <summary>"HH:mm", local time.</summary>
    public string? OpeningTime { get; init; }
    public string? ClosingTime { get; init; }

    /// <summary>False: closed for good or for a while. It takes no new orders.</summary>
    public bool IsActive { get; init; }
    public double AverageRating { get; init; }
    public int ReviewCount { get; init; }

    /// <summary>
    /// One pharmacy, for admins only: orders still to be delivered. Closing the pharmacy keeps them, already paid for,
    /// until someone cancels (and so refunds) them.
    /// </summary>
    public int? OpenOrders { get; init; }
}

/// <summary>PATCH /stores/{id}: false closes it, true reopens it.</summary>
public record SetStoreActiveDto(bool IsActive);

/// <summary>POST /stores and PUT /stores/{id}: what an admin says about a pharmacy.</summary>
public record SaveStoreDto
{
    public string StoreName { get; init; } = string.Empty;
    public string StoreAddress { get; init; } = string.Empty;
    public string ContactNumber { get; init; } = string.Empty;

    /// <summary>Local time. One that closes after midnight closes "earlier" than it opens.</summary>
    public TimeOnly? OpeningTime { get; init; }
    public TimeOnly? ClosingTime { get; init; }
}

/// <summary>GET /stores/{id}/inventory</summary>
public record StoreWithInventoryDto : StoreDto
{
    public IReadOnlyList<InventoryItemDto> Inventory { get; init; } = [];
}

public record InventoryItemDto
{
    public int InventoryId { get; init; }
    public int MedicineId { get; init; }
    public string MedicineName { get; init; } = string.Empty;
    public int? Mg { get; init; }

    /// <summary>What an owner pays per unit at this store.</summary>
    public decimal Price { get; init; }

    /// <summary>The catalogue price, which applies unless the store set its own.</summary>
    public decimal ListPrice { get; init; }

    public int Quantity { get; init; }
    public bool RequiresPrescription { get; init; }
    public DateTime? LastRestocked { get; init; }
}

/// <summary>PUT /stores/{id}/inventory/{medicineId}: the stock and price of one medicine, added if it's new to the store.</summary>
public record UpdateInventoryDto
{
    public int Quantity { get; init; }

    /// <summary>
    /// The quantity the manager was looking at, or null when adding a medicine. If orders have changed the stock
    /// since, the update is refused (409) rather than overwriting it.
    /// </summary>
    public int? ExpectedQuantity { get; init; }

    /// <summary>The store's own price; null sells at the catalogue price.</summary>
    public decimal? Price { get; init; }
}

/// <summary>A catalogue medicine a store could start stocking.</summary>
public record MedicineOptionDto(int MedicineId, string MedicineName, int? Mg, string? Manufacturer, decimal ListPrice, bool RequiresPrescription);

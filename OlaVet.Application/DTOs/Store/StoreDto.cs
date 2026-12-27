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

    public bool IsActive { get; init; }
    public double AverageRating { get; init; }
    public int ReviewCount { get; init; }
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
    public decimal Price { get; init; }
    public int Quantity { get; init; }
    public bool RequiresPrescription { get; init; }
    public DateTime? LastRestocked { get; init; }
}

// =============================================
// File: OlaVet.Domain/Interfaces/IStoreRepository.cs
// Specific repository for Store entity
// =============================================

using OlaVet.Domain.Entities;

namespace OlaVet.Domain.Interfaces;

/// <summary>
/// Store-specific repository methods
/// </summary>
public interface IStoreRepository : IRepository<Store>
{
    /// <summary>
    /// Get store with inventory
    /// </summary>
    Task<Store?> GetWithInventoryAsync(int storeId);

    /// <summary>
    /// Search stores by name or address
    /// </summary>
    Task<IEnumerable<Store>> SearchAsync(string searchTerm, bool includeClosed);

    /// <summary>
    /// Get stores with a specific medicine in stock
    /// </summary>
    Task<IEnumerable<Store>> GetStoresWithMedicineAsync(int medicineId);

    /// <summary>
    /// Get top rated stores
    /// </summary>
    Task<IEnumerable<Store>> GetTopRatedAsync(int count = 10);

    /// <summary>
    /// Get currently open stores
    /// </summary>
    Task<IEnumerable<Store>> GetOpenStoresAsync(TimeOnly localTime);

    /// <summary>Catalogue medicines the store doesn't stock yet, by name; <paramref name="search"/> matches name or maker.</summary>
    Task<IReadOnlyList<Medicine>> GetMedicinesNotStockedAsync(int storeId, string? search, int count, CancellationToken cancellationToken = default);

    /// <summary>The store's inventory rows (with medicine) for the given medicines, tracked for updates.</summary>
    Task<IReadOnlyList<Inventory>> GetInventoryAsync(int storeId, IReadOnlyCollection<int> medicineIds);
}

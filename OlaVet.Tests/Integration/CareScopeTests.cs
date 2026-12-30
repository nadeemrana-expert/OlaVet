using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;

namespace OlaVet.Tests.Integration;

/// <summary>
/// Need to know, on PostgreSQL with the demo data: each role signs in and the pets, owners and reviews it gets
/// back are compared with what the database says it's connected to (see CareScope). A vet sees their patients
/// and clients, a lab technician the pets booked at their lab, a pet owner themselves; wallets and payments stay
/// with the owner and admins.
/// </summary>
[Collection(SeededPostgres.Name)]
public sealed class CareScopeTests(SeededPostgresDatabase database) : IAsyncLifetime
{
    private PostgresApiFactory _api = null!;

    public Task InitializeAsync()
    {
        _api = new PostgresApiFactory(database);
        return Task.CompletedTask;
    }

    public async Task DisposeAsync() => await _api.DisposeAsync();

    [PostgresFact]
    public async Task A_pet_owner_finds_only_themselves_in_the_owner_directory()
    {
        var owner = await _api.SignInAsync("owner1@demo.olavet.local");
        var me = owner.Id("petOwnerId")!.Value;

        (await OwnerIdsAsync(owner, "/api/petowners?pageSize=100")).Should().Equal(me);
        (await OwnerIdsAsync(owner, "/api/petowners/search?term=a")).Should().BeSubsetOf([me]);

        await using var db = database.CreateContext();
        var other = await db.PetOwners.Where(o => o.IsActive && o.PetOwnerId != me).Select(o => o.PetOwnerId).FirstAsync();
        (await owner.Http.GetAsync($"/api/petowners/{other}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [PostgresFact]
    public async Task A_vet_sees_their_patients_and_clients_and_no_one_else()
    {
        var vet = await _api.SignInAsync("vet1@demo.olavet.local");
        var vetId = vet.Id("vetId")!.Value;

        await using var db = database.CreateContext();
        var patients = await db.VetAppointments.Where(a => a.VetId == vetId && a.Pet.IsActive)
            .Select(a => a.PetId).Distinct().ToListAsync();
        var clients = await db.VetAppointments.Where(a => a.VetId == vetId && a.PetOwner.IsActive)
            .Select(a => a.PetOwnerId).Distinct().ToListAsync();
        patients.Should().NotBeEmpty("the demo data gives vet1 appointments");

        (await PetIdsAsync(vet, "/api/pets?pageSize=100")).Should().BeEquivalentTo(patients);
        (await OwnerIdsAsync(vet, "/api/petowners?pageSize=100")).Should().BeEquivalentTo(clients);
        (await SpeciesTotalAsync(vet)).Should().Be(patients.Count);

        var stranger = await db.Pets.Where(p => p.IsActive && !p.VetAppointments.Any(a => a.VetId == vetId))
            .Select(p => new { p.PetId, p.PetOwnerId }).FirstAsync();
        (await vet.Http.GetAsync($"/api/pets/{stranger.PetId}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await vet.Http.GetAsync($"/api/pets/{stranger.PetId}/with-owner")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await PetIdsAsync(vet, $"/api/pets/owner/{stranger.PetOwnerId}")).Should().BeSubsetOf(patients);

        // A client's profile is visible, without the wallet; their money and their other pets aren't.
        var client = clients[0];
        var profile = await vet.Http.GetFromJsonAsync<JsonElement>($"/api/petowners/{client}");
        profile.GetProperty("wallet").ValueKind.Should().Be(JsonValueKind.Null);
        var withPets = await vet.Http.GetFromJsonAsync<JsonElement>($"/api/petowners/{client}/with-pets");
        withPets.GetProperty("pets").EnumerateArray().Select(p => p.GetProperty("petId").GetInt32()).Should().BeSubsetOf(patients);
        (await vet.Http.GetAsync($"/api/petowners/{client}/payment-summary")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await vet.Http.GetAsync($"/api/petowners/{client}/wallet-transactions")).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [PostgresFact]
    public async Task Searching_pets_covers_every_page_but_stays_inside_the_scope()
    {
        await using var db = database.CreateContext();
        var pets = await db.Pets.Where(p => p.IsActive).OrderBy(p => p.Name).ToListAsync();
        var last = pets[^1]; // on the last page of the unfiltered list

        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        (await PetIdsAsync(admin, $"/api/pets?search={last.Name.ToUpperInvariant()}&pageSize=100")).Should().Contain(last.PetId);
        (await PetIdsAsync(admin, $"/api/pets?species={last.Species.ToLowerInvariant()}&pageSize=100"))
            .Should().BeEquivalentTo(pets.Where(p => p.Species == last.Species).Select(p => p.PetId));
        (await PetIdsAsync(admin, "/api/pets?search=%25")).Should().BeEmpty("% is a character to find, not a wildcard");

        var owner = await _api.SignInAsync("owner1@demo.olavet.local");
        var ownerId = owner.Id("petOwnerId");
        var someoneElses = pets.First(p => p.PetOwnerId != ownerId);
        (await PetIdsAsync(owner, $"/api/pets?search={someoneElses.Name}&pageSize=100")).Should().NotContain(someoneElses.PetId);

        // Staff find a pet by its owner's name too; owners don't, it would be on every pet they have.
        var name = (await db.PetOwners.SingleAsync(o => o.PetOwnerId == ownerId)).OwnerName;
        (await PetIdsAsync(admin, $"/api/pets?search={Uri.EscapeDataString(name)}&pageSize=100"))
            .Should().Contain(pets.Where(p => p.PetOwnerId == ownerId).Select(p => p.PetId));
        (await PetIdsAsync(owner, $"/api/pets?search={Uri.EscapeDataString(name)}")).Should().BeEmpty();
    }

    [PostgresFact]
    public async Task A_lab_technician_sees_the_pets_booked_at_their_lab()
    {
        var tech = await _api.SignInAsync("lab1@demo.olavet.local");
        var labId = tech.Id("labId")!.Value;

        await using var db = database.CreateContext();
        var booked = await db.LabAppointments.Where(a => a.LabId == labId && a.Pet.IsActive)
            .Select(a => a.PetId).Distinct().ToListAsync();
        booked.Should().NotBeEmpty("the demo data books pets at lab1");

        (await PetIdsAsync(tech, "/api/pets?pageSize=100")).Should().BeEquivalentTo(booked);
        (await tech.Http.GetAsync("/api/petowners")).StatusCode.Should().Be(HttpStatusCode.Forbidden);

        var stranger = await db.Pets.Where(p => p.IsActive && !p.LabAppointments.Any(a => a.LabId == labId))
            .Select(p => p.PetId).FirstAsync();
        (await tech.Http.GetAsync($"/api/pets/{stranger}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [PostgresFact]
    public async Task An_admin_still_sees_everyone()
    {
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);

        await using var db = database.CreateContext();
        var owners = await db.PetOwners.CountAsync(o => o.IsActive);
        var pets = await db.Pets.CountAsync(p => p.IsActive);

        var directory = await admin.Http.GetFromJsonAsync<JsonElement>("/api/petowners?pageSize=1");
        directory.GetProperty("totalCount").GetInt32().Should().Be(owners);
        (await SpeciesTotalAsync(admin)).Should().Be(pets);
    }

    [PostgresFact]
    public async Task The_status_counts_add_up_to_every_appointment()
    {
        await using var db = database.CreateContext();
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        var stats = await admin.Http.GetFromJsonAsync<JsonElement>("/api/dashboard/appointments");

        Total(stats.GetProperty("vetAppointments")).Should().Be(await db.VetAppointments.CountAsync());
        Total(stats.GetProperty("labAppointments")).Should().Be(await db.LabAppointments.CountAsync());

        static int Total(JsonElement counts) =>
            new[] { "scheduled", "completed", "cancelled", "rejected", "noShow" }.Sum(s => counts.GetProperty(s).GetInt32());
    }

    [PostgresFact]
    public async Task Recent_reviews_are_about_the_provider_or_written_by_the_owner()
    {
        await using var db = database.CreateContext();

        var vet = await _api.SignInAsync("vet1@demo.olavet.local");
        var vetId = vet.Id("vetId")!.Value;
        (await ReviewsAsync(vet)).Should().HaveCount(Math.Min(10, await db.VetReviews.CountAsync(r => r.VetId == vetId)))
            .And.OnlyContain(r => r.Type == "Vet" && r.EntityId == vetId);

        var tech = await _api.SignInAsync("lab1@demo.olavet.local");
        var labId = tech.Id("labId")!.Value;
        (await ReviewsAsync(tech)).Should().HaveCount(Math.Min(10, await db.LabReviews.CountAsync(r => r.LabId == labId)))
            .And.OnlyContain(r => r.Type == "Lab" && r.EntityId == labId);

        var manager = await _api.SignInAsync("store1@demo.olavet.local");
        var storeId = manager.Id("storeId")!.Value;
        (await ReviewsAsync(manager)).Should().HaveCount(Math.Min(10, await db.StoreReviews.CountAsync(r => r.StoreId == storeId)))
            .And.OnlyContain(r => r.Type == "Store" && r.EntityId == storeId);

        var owner = await _api.SignInAsync("owner1@demo.olavet.local");
        var ownerId = owner.Id("petOwnerId")!.Value;
        var written = await db.VetReviews.CountAsync(r => r.PetOwnerId == ownerId) +
                      await db.LabReviews.CountAsync(r => r.PetOwnerId == ownerId) +
                      await db.StoreReviews.CountAsync(r => r.PetOwnerId == ownerId);
        var mine = await ReviewsAsync(owner);
        mine.Should().HaveCount(Math.Min(10, written));
        foreach (var review in mine)
        {
            var author = review.Type switch
            {
                "Vet" => await db.VetReviews.Where(r => r.VetReviewId == review.Id).Select(r => r.PetOwnerId).SingleAsync(),
                "Lab" => await db.LabReviews.Where(r => r.LabReviewId == review.Id).Select(r => r.PetOwnerId).SingleAsync(),
                _ => await db.StoreReviews.Where(r => r.StoreReviewId == review.Id).Select(r => r.PetOwnerId).SingleAsync(),
            };
            author.Should().Be(ownerId);
        }
    }

    // ------------------------------------------------------------------ helpers

    private static async Task<List<int>> PetIdsAsync(SignedInClient user, string url) =>
        Items(await user.Http.GetFromJsonAsync<JsonElement>(url)).Select(p => p.GetProperty("petId").GetInt32()).ToList();

    private static async Task<List<int>> OwnerIdsAsync(SignedInClient user, string url) =>
        Items(await user.Http.GetFromJsonAsync<JsonElement>(url)).Select(o => o.GetProperty("petOwnerId").GetInt32()).ToList();

    private static async Task<int> SpeciesTotalAsync(SignedInClient user) =>
        (await user.Http.GetFromJsonAsync<JsonElement>("/api/dashboard/species-distribution"))
            .EnumerateArray().Sum(s => s.GetProperty("count").GetInt32());

    private static async Task<List<(string Type, int Id, int EntityId)>> ReviewsAsync(SignedInClient user) =>
        (await user.Http.GetFromJsonAsync<JsonElement>("/api/dashboard/recent-reviews?count=10"))
            .EnumerateArray()
            .Select(r => (r.GetProperty("reviewType").GetString()!, r.GetProperty("reviewId").GetInt32(), r.GetProperty("entityId").GetInt32()))
            .ToList();

    /// <summary>A paged result's items, or a plain array.</summary>
    private static IEnumerable<JsonElement> Items(JsonElement json) =>
        json.ValueKind == JsonValueKind.Array ? json.EnumerateArray() : json.GetProperty("items").EnumerateArray();
}

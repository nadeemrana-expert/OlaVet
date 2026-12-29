using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;

namespace OlaVet.Tests.Integration;

/// <summary>
/// What staff manage themselves, end to end on PostgreSQL: a pharmacy's stock and prices, a lab's tests and fees,
/// and the admin's staff accounts. Each checks what an owner then sees and pays, and that colleagues are kept out.
/// </summary>
[Collection(SeededPostgres.Name)]
public sealed class StaffToolsTests(SeededPostgresDatabase database) : IAsyncLifetime
{
    private PostgresApiFactory _api = null!;

    public Task InitializeAsync()
    {
        _api = new PostgresApiFactory(database);
        return Task.CompletedTask;
    }

    public async Task DisposeAsync() => await _api.DisposeAsync();

    // ------------------------------------------------------------------ stock and prices

    [PostgresFact]
    public async Task A_managers_price_is_what_owners_see_and_pay()
    {
        var manager = await _api.SignInAsync("store1@demo.olavet.local");
        var storeId = manager.Id("storeId")!.Value;
        var item = await StockedItemAsync(storeId);

        var saved = await PutStockAsync(manager, storeId, item.MedicineId, quantity: item.Quantity + 5, expected: item.Quantity, price: 123.45m);
        saved.StatusCode.Should().Be(HttpStatusCode.OK);

        var (owner, ownerId, _) = await NewOwnerAsync(1000);
        var shelf = await owner.Http.GetFromJsonAsync<JsonElement>($"/api/stores/{storeId}/inventory");
        var seen = shelf.GetProperty("inventory").EnumerateArray().Single(i => i.GetProperty("medicineId").GetInt32() == item.MedicineId);
        seen.GetProperty("price").GetDecimal().Should().Be(123.45m);
        seen.GetProperty("listPrice").GetDecimal().Should().Be(item.ListPrice);

        var order = await owner.Http.PostAsJsonAsync("/api/orders",
            new { petOwnerId = ownerId, storeId, items = new[] { new { medicineId = item.MedicineId, quantity = 2 } } });
        order.StatusCode.Should().Be(HttpStatusCode.Created);
        (await order.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("totalAmount").GetDecimal().Should().Be(246.90m);

        // The page the manager still has open shows the stock from before the order: saving it must not bring the
        // two sold units back.
        var stale = await PutStockAsync(manager, storeId, item.MedicineId, quantity: 50, expected: item.Quantity + 5, price: null);
        stale.StatusCode.Should().Be(HttpStatusCode.Conflict);
        await using var db = database.CreateContext();
        (await db.Inventories.SingleAsync(i => i.StoreId == storeId && i.MedicineId == item.MedicineId)).Quantity.Should().Be(item.Quantity + 3);

        // Null goes back to the catalogue price.
        var reset = await PutStockAsync(manager, storeId, item.MedicineId, quantity: 50, expected: item.Quantity + 3, price: null);
        (await reset.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("price").GetDecimal().Should().Be(item.ListPrice);
    }

    [PostgresFact]
    public async Task A_manager_adds_a_medicine_from_the_catalogue_once()
    {
        var manager = await _api.SignInAsync("store2@demo.olavet.local");
        var storeId = manager.Id("storeId")!.Value;
        var options = await manager.Http.GetFromJsonAsync<JsonElement>($"/api/stores/{storeId}/medicines-to-add");
        var medicineId = options.EnumerateArray().First().GetProperty("medicineId").GetInt32();

        (await PutStockAsync(manager, storeId, medicineId, quantity: 10, expected: null, price: null)).StatusCode.Should().Be(HttpStatusCode.OK);

        // Adding it again (another tab) is a conflict, not a silent overwrite, and it's no longer on offer.
        (await PutStockAsync(manager, storeId, medicineId, quantity: 99, expected: null, price: null)).StatusCode.Should().Be(HttpStatusCode.Conflict);
        var after = await manager.Http.GetFromJsonAsync<JsonElement>($"/api/stores/{storeId}/medicines-to-add");
        after.EnumerateArray().Select(m => m.GetProperty("medicineId").GetInt32()).Should().NotContain(medicineId);
    }

    [PostgresFact]
    public async Task Only_the_pharmacys_own_manager_changes_its_stock()
    {
        var storeId = (await _api.SignInAsync("store1@demo.olavet.local")).Id("storeId")!.Value;
        var item = await StockedItemAsync(storeId);

        foreach (var email in new[] { "store2@demo.olavet.local", "vet1@demo.olavet.local", "lab1@demo.olavet.local", "owner1@demo.olavet.local" })
        {
            var user = await _api.SignInAsync(email);
            (await PutStockAsync(user, storeId, item.MedicineId, 1, item.Quantity, null)).StatusCode.Should().Be(HttpStatusCode.Forbidden, email);
            (await user.Http.GetAsync($"/api/stores/{storeId}/medicines-to-add")).StatusCode.Should().Be(HttpStatusCode.Forbidden, email);
        }
    }

    [PostgresTheory]
    [InlineData(-1, null)]
    [InlineData(100_001, null)]
    [InlineData(5, 0.0)]
    [InlineData(5, 10.005)]
    public async Task Impossible_stock_and_prices_are_refused(int quantity, double? price)
    {
        var manager = await _api.SignInAsync("store1@demo.olavet.local");
        var storeId = manager.Id("storeId")!.Value;
        var item = await StockedItemAsync(storeId);

        (await PutStockAsync(manager, storeId, item.MedicineId, quantity, item.Quantity, (decimal?)price)).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
    }

    // ------------------------------------------------------------------ lab tests

    [PostgresFact]
    public async Task A_labs_fee_and_choice_of_tests_apply_to_new_bookings()
    {
        var tech = await _api.SignInAsync("lab1@demo.olavet.local");
        var labId = tech.Id("labId")!.Value;
        await using var db = database.CreateContext();
        var discount = await db.Labs.Where(l => l.LabId == labId).Select(l => l.Discount).SingleAsync();
        var tests = await db.LabTests.Where(t => t.IsActive).OrderBy(t => t.LabTestId).Select(t => t.LabTestId).Take(2).ToListAsync();
        var (priced, dropped) = (tests[0], tests[1]);

        (await tech.Http.PutAsJsonAsync($"/api/labs/{labId}/test-settings/{priced}", new { isOffered = true, fee = 800 })).StatusCode.Should().Be(HttpStatusCode.OK);
        (await tech.Http.PutAsJsonAsync($"/api/labs/{labId}/test-settings/{dropped}", new { isOffered = false })).StatusCode.Should().Be(HttpStatusCode.OK);

        var expected = Math.Round(800 * (1 - discount / 100), 2, MidpointRounding.AwayFromZero);
        var (owner, ownerId, petId) = await NewOwnerAsync(5000);
        var offered = (await owner.Http.GetFromJsonAsync<JsonElement>($"/api/labs/{labId}/tests")).EnumerateArray().ToList();
        offered.Single(t => t.GetProperty("labTestId").GetInt32() == priced).GetProperty("price").GetDecimal().Should().Be(expected);
        offered.Select(t => t.GetProperty("labTestId").GetInt32()).Should().NotContain(dropped);

        var booking = await BookAsync(owner, ownerId, petId, labId, priced);
        booking.StatusCode.Should().Be(HttpStatusCode.Created);
        (await booking.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("totalFee").GetDecimal().Should().Be(expected);

        var refused = await BookAsync(owner, ownerId, petId, labId, dropped);
        refused.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await refused.Content.ReadAsStringAsync()).Should().Contain("offer");

        // Another lab still offers it.
        var otherLab = await db.Labs.Where(l => l.IsActive && l.LabId != labId).Select(l => l.LabId).FirstAsync();
        var elsewhere = await owner.Http.GetFromJsonAsync<JsonElement>($"/api/labs/{otherLab}/tests");
        elsewhere.EnumerateArray().Select(t => t.GetProperty("labTestId").GetInt32()).Should().Contain(dropped);
        (await tech.Http.PutAsJsonAsync($"/api/labs/{otherLab}/test-settings/{priced}", new { isOffered = false })).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await owner.Http.GetAsync($"/api/labs/{labId}/test-settings")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    // ------------------------------------------------------------------ staff accounts

    [PostgresFact]
    public async Task Deactivating_a_staff_account_signs_it_out_until_it_is_reactivated()
    {
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        var labId = (await _api.SignInAsync("lab2@demo.olavet.local")).Id("labId")!.Value;
        var email = $"tech-{Guid.NewGuid():N}@integration.test";
        (await admin.Http.PostAsJsonAsync("/api/auth/create-staff-account", new
        {
            email, password = PostgresDatabase.Password, firstName = "Temp", lastName = "Tech", role = "LabTechnician", entityId = labId,
        })).EnsureSuccessStatusCode();

        // Signed in, with the refresh cookie a browser would keep.
        var browser = _api.CreateClient(new() { BaseAddress = new Uri("https://localhost"), HandleCookies = false });
        var login = await browser.PostAsJsonAsync("/api/auth/login", new { email, password = PostgresDatabase.Password });
        login.EnsureSuccessStatusCode();
        var cookie = login.Headers.GetValues("Set-Cookie").Single().Split(';')[0];

        var staff = await admin.Http.GetFromJsonAsync<JsonElement>("/api/staff");
        var account = staff.EnumerateArray().Single(s => s.GetProperty("email").GetString() == email);
        account.GetProperty("role").GetString().Should().Be("LabTechnician");
        account.GetProperty("entityId").GetInt32().Should().Be(labId);
        var url = $"/api/staff/{account.GetProperty("userId").GetInt32()}";

        (await admin.Http.PatchAsJsonAsync(url, new { isActive = false })).StatusCode.Should().Be(HttpStatusCode.OK);
        (await browser.PostAsJsonAsync("/api/auth/login", new { email, password = PostgresDatabase.Password })).StatusCode
            .Should().Be(HttpStatusCode.Unauthorized);
        using (var refresh = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh-token"))
        {
            refresh.Headers.Add("Cookie", cookie);
            (await browser.SendAsync(refresh)).StatusCode.Should().Be(HttpStatusCode.Unauthorized, "its sessions ended too");
        }

        (await admin.Http.PatchAsJsonAsync(url, new { isActive = true })).StatusCode.Should().Be(HttpStatusCode.OK);
        (await browser.PostAsJsonAsync("/api/auth/login", new { email, password = PostgresDatabase.Password })).StatusCode
            .Should().Be(HttpStatusCode.OK);
    }

    [PostgresFact]
    public async Task Staff_accounts_are_for_admins_and_list_only_staff()
    {
        foreach (var email in new[] { "vet1@demo.olavet.local", "store1@demo.olavet.local", "lab1@demo.olavet.local", "owner1@demo.olavet.local" })
        {
            (await (await _api.SignInAsync(email)).Http.GetAsync("/api/staff")).StatusCode.Should().Be(HttpStatusCode.Forbidden, email);
        }

        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        var staff = await admin.Http.GetFromJsonAsync<JsonElement>("/api/staff");
        staff.EnumerateArray().Select(s => s.GetProperty("role").GetString()).Distinct()
            .Should().BeEquivalentTo("Vet", "LabTechnician", "StoreManager");

        // Owners and admins can't be switched off through here.
        (await admin.Http.PatchAsJsonAsync($"/api/staff/{admin.Id("userId")}", new { isActive = false })).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    // ------------------------------------------------------------------ helpers

    private async Task<(int MedicineId, int Quantity, decimal ListPrice)> StockedItemAsync(int storeId)
    {
        await using var db = database.CreateContext();
        var item = await db.Inventories.Where(i => i.StoreId == storeId && i.Quantity > 5 && i.Medicine.IsActive).OrderBy(i => i.InventoryId)
            .Select(i => new { i.MedicineId, i.Quantity, i.Medicine.Price }).FirstAsync();
        return (item.MedicineId, item.Quantity, item.Price);
    }

    private static Task<HttpResponseMessage> PutStockAsync(SignedInClient user, int storeId, int medicineId, int quantity, int? expected, decimal? price) =>
        user.Http.PutAsJsonAsync($"/api/stores/{storeId}/inventory/{medicineId}", new { quantity, expectedQuantity = expected, price });

    private static Task<HttpResponseMessage> BookAsync(SignedInClient owner, int ownerId, int petId, int labId, int testId) =>
        owner.Http.PostAsJsonAsync("/api/appointments/lab", new
        {
            petId, petOwnerId = ownerId, labId, testIds = new[] { testId }, appointmentDateTime = DateTimeOffset.UtcNow.AddDays(3),
        });

    private async Task<(SignedInClient Client, int OwnerId, int PetId)> NewOwnerAsync(decimal funds)
    {
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        var email = $"owner-{Guid.NewGuid():N}@integration.test";
        (await admin.Http.PostAsJsonAsync("/api/auth/register", new
        {
            email, password = PostgresDatabase.Password, confirmPassword = PostgresDatabase.Password,
            firstName = "Test", lastName = "Owner", gdprConsent = true,
        })).EnsureSuccessStatusCode();
        var owner = await _api.SignInAsync(email);
        var ownerId = owner.Id("petOwnerId")!.Value;
        (await admin.Http.PostAsJsonAsync($"/api/petowners/{ownerId}/add-funds", new { amount = funds, reference = "Test" })).EnsureSuccessStatusCode();
        var pet = await (await owner.Http.PostAsJsonAsync("/api/pets", new { petOwnerId = ownerId, name = "Rex", species = "Dog" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        return (owner, ownerId, pet.GetProperty("petId").GetInt32());
    }
}

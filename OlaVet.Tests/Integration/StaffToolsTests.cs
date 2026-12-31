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

    // ------------------------------------------------------------------ catalogue

    [PostgresFact]
    public async Task A_new_medicine_can_be_stocked_and_sold_until_it_is_retired()
    {
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        var name = $"Newmed {Guid.NewGuid():N}";
        object Medicine(decimal price, bool isActive = true) => new { medicineName = name, mg = 50, price, requiresPrescription = false, isActive };
        var created = await admin.Http.PostAsJsonAsync("/api/catalogue/medicines", Medicine(200));
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        var id = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("medicineId").GetInt32();
        (await admin.Http.PostAsJsonAsync("/api/catalogue/medicines", new { medicineName = name.ToUpperInvariant(), mg = 50, price = 1 }))
            .StatusCode.Should().Be(HttpStatusCode.Conflict, "same name and strength");

        var manager = await _api.SignInAsync("store2@demo.olavet.local");
        var storeId = manager.Id("storeId")!.Value;
        (await PutStockAsync(manager, storeId, id, quantity: 10, expected: null, price: null)).StatusCode.Should().Be(HttpStatusCode.OK);

        // A new catalogue price reaches a pharmacy that hasn't set its own, but not an order already placed.
        var (owner, ownerId, _) = await NewOwnerAsync(2000);
        object order = new { petOwnerId = ownerId, storeId, items = new[] { new { medicineId = id, quantity = 1 } } };
        var first = await (await owner.Http.PostAsJsonAsync("/api/orders", order)).Content.ReadFromJsonAsync<JsonElement>();
        (await admin.Http.PutAsJsonAsync($"/api/catalogue/medicines/{id}", Medicine(300))).StatusCode.Should().Be(HttpStatusCode.OK);
        var second = await (await owner.Http.PostAsJsonAsync("/api/orders", order)).Content.ReadFromJsonAsync<JsonElement>();
        second.GetProperty("totalAmount").GetDecimal().Should().Be(300);
        var past = await owner.Http.GetFromJsonAsync<JsonElement>($"/api/orders/{first.GetProperty("medicineOrderId").GetInt32()}");
        past.GetProperty("totalAmount").GetDecimal().Should().Be(200);

        // Retired: off the shelf and out of the catalogue to add from; the past order still names it.
        (await admin.Http.PutAsJsonAsync($"/api/catalogue/medicines/{id}", Medicine(300, isActive: false))).StatusCode.Should().Be(HttpStatusCode.OK);
        (await owner.Http.PostAsJsonAsync("/api/orders", order)).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await owner.Http.GetStringAsync($"/api/stores/{storeId}/inventory")).Should().NotContain(name);
        (await owner.Http.GetStringAsync($"/api/orders/{first.GetProperty("medicineOrderId").GetInt32()}")).Should().Contain(name);
        Items(await admin.Http.GetFromJsonAsync<JsonElement>($"/api/catalogue/medicines?search={name}")).Should().BeEmpty();
        Items(await admin.Http.GetFromJsonAsync<JsonElement>($"/api/catalogue/medicines?search={name}&includeRetired=true")).Should().ContainSingle();
    }

    [PostgresFact]
    public async Task A_new_lab_test_is_offered_everywhere_until_it_is_retired()
    {
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        var name = $"Newtest {Guid.NewGuid():N}";
        var created = await admin.Http.PostAsJsonAsync("/api/catalogue/lab-tests", new { labTestName = name, testFee = 900, turnaroundTimeHours = 24 });
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        var id = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("labTestId").GetInt32();

        var tech = await _api.SignInAsync("lab2@demo.olavet.local");
        var labTests = $"/api/labs/{tech.Id("labId")}/tests";
        (await tech.Http.GetStringAsync(labTests)).Should().Contain(name);
        (await admin.Http.PostAsJsonAsync("/api/catalogue/lab-tests", new { labTestName = name, testFee = 1 })).StatusCode.Should().Be(HttpStatusCode.Conflict);

        (await admin.Http.PutAsJsonAsync($"/api/catalogue/lab-tests/{id}", new { labTestName = name, testFee = 900, isActive = false }))
            .StatusCode.Should().Be(HttpStatusCode.OK);
        (await tech.Http.GetStringAsync(labTests)).Should().NotContain(name);
        (await admin.Http.PutAsJsonAsync($"/api/catalogue/lab-tests/{id}", new { labTestName = name, testFee = 0 })).StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [PostgresFact]
    public async Task Only_admins_manage_the_catalogue()
    {
        foreach (var email in new[] { "store1@demo.olavet.local", "lab1@demo.olavet.local", "vet1@demo.olavet.local", "owner1@demo.olavet.local" })
        {
            var user = await _api.SignInAsync(email);
            (await user.Http.GetAsync("/api/catalogue/medicines")).StatusCode.Should().Be(HttpStatusCode.Forbidden, email);
            (await user.Http.PostAsJsonAsync("/api/catalogue/lab-tests", new { labTestName = "Nope", testFee = 1 })).StatusCode.Should().Be(HttpStatusCode.Forbidden, email);
        }
    }

    // ------------------------------------------------------------------ new labs and pharmacies

    [PostgresFact]
    public async Task An_admin_opens_a_lab_and_its_technician_starts_work()
    {
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        object Lab(string phone) => new { labName = "New Lab", specialization = "Blood tests", labAddress = "1 Mall Road", contactNumber = phone, discount = 10 };
        var created = await admin.Http.PostAsJsonAsync("/api/labs", Lab("0301-0000001"));
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        var labId = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("labId").GetInt32();
        (await admin.Http.PostAsJsonAsync("/api/labs", Lab("0301-0000001"))).StatusCode.Should().Be(HttpStatusCode.Conflict);

        var tech = await NewStaffAsync(admin, "LabTechnician", labId);
        tech.Id("labId").Should().Be(labId);
        (await tech.Http.GetAsync($"/api/labs/{labId}/test-settings")).StatusCode.Should().Be(HttpStatusCode.OK);
        (await tech.Http.PutAsJsonAsync($"/api/labs/{labId}", Lab("0301-0000002"))).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await tech.Http.PostAsJsonAsync("/api/labs", Lab("0301-0000003"))).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await admin.Http.PutAsJsonAsync($"/api/labs/{labId}", Lab("0301-0000002"))).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [PostgresFact]
    public async Task An_admin_opens_a_pharmacy_and_its_manager_fills_the_shelves()
    {
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        object Store(string closes) => new { storeName = "Night Pharmacy", storeAddress = "1 Mall Road", contactNumber = "0302-0000001", openingTime = "18:00", closingTime = closes };
        (await admin.Http.PostAsJsonAsync("/api/stores", Store("18:00"))).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var created = await admin.Http.PostAsJsonAsync("/api/stores", Store("02:00"));
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        var store = await created.Content.ReadFromJsonAsync<JsonElement>();
        store.GetProperty("closingTime").GetString().Should().Be("02:00");
        var storeId = store.GetProperty("storeId").GetInt32();
        (await admin.Http.GetAsync("/api/stores/open")).StatusCode.Should().Be(HttpStatusCode.OK, "the query runs on PostgreSQL");

        var manager = await NewStaffAsync(admin, "StoreManager", storeId);
        var options = await manager.Http.GetFromJsonAsync<JsonElement>($"/api/stores/{storeId}/medicines-to-add");
        var medicineId = options.EnumerateArray().First().GetProperty("medicineId").GetInt32();
        (await PutStockAsync(manager, storeId, medicineId, quantity: 10, expected: null, price: null)).StatusCode.Should().Be(HttpStatusCode.OK);
        (await manager.Http.PutAsJsonAsync($"/api/stores/{storeId}", Store("03:00"))).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await admin.Http.PutAsJsonAsync($"/api/stores/{storeId}", Store("03:00"))).StatusCode.Should().Be(HttpStatusCode.OK);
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
    public async Task A_deactivated_vet_gets_no_new_bookings_but_keeps_the_ones_already_paid_for()
    {
        // A vet of our own, so the other tests' demo vets stay bookable.
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        var vet = await (await admin.Http.PostAsJsonAsync("/api/vets", new { vetName = "Dr. Leaving", specialization = "Departures", clinicLocation = "Lahore", fee = 500, contactNumber = "0300-1234567" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        var vetId = vet.GetProperty("vetId").GetInt32();
        var windows = Enum.GetNames<DayOfWeek>().Select(d => new { dayOfWeek = d, startTime = "09:00", endTime = "12:00", slotDurationMinutes = 30 });
        (await admin.Http.PutAsJsonAsync($"/api/vets/{vetId}/availability", new { windows })).EnsureSuccessStatusCode();
        var (owner, ownerId, petId) = await NewOwnerAsync(2000);
        var day = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(3)).ToString("yyyy-MM-dd");
        var slotsUrl = $"/api/appointments/vet/available-slots?vetId={vetId}&date={day}";
        var slots = (await owner.Http.GetFromJsonAsync<JsonElement>(slotsUrl)).EnumerateArray().Select(s => s.GetProperty("startTime").GetDateTimeOffset()).ToList();
        Task<HttpResponseMessage> Book(DateTimeOffset at) => owner.Http.PostAsJsonAsync("/api/appointments/vet",
            new { petId, petOwnerId = ownerId, vetId, appointmentType = "Clinic", appointmentDateTime = at });

        // No account yet: bookable, as admins look after such vets.
        (await Book(slots[0])).StatusCode.Should().Be(HttpStatusCode.Created);

        (await admin.Http.PostAsJsonAsync("/api/auth/create-staff-account", new
        {
            email = $"vet-{Guid.NewGuid():N}@integration.test", password = PostgresDatabase.Password, firstName = "Lee", lastName = "Ving", role = "Vet", entityId = vetId,
        })).EnsureSuccessStatusCode();
        var account = (await admin.Http.GetFromJsonAsync<JsonElement>("/api/staff")).EnumerateArray()
            .Single(s => s.GetProperty("role").GetString() == "Vet" && s.GetProperty("entityId").GetInt32() == vetId);
        account.GetProperty("upcomingVisits").GetInt32().Should().Be(1);
        var staffUrl = $"/api/staff/{account.GetProperty("userId").GetInt32()}";
        (await admin.Http.PatchAsJsonAsync(staffUrl, new { isActive = false })).EnsureSuccessStatusCode();

        // Gone from everything an owner chooses from, and refused if asked for directly.
        foreach (var list in new[] { "/api/vets?pageSize=100", "/api/vets/search?term=leaving", "/api/vets/with-ratings", "/api/vets/specialization/Departures" })
        {
            Items(await owner.Http.GetFromJsonAsync<JsonElement>(list)).Select(v => v.GetProperty("vetId").GetInt32()).Should().NotContain(vetId, list);
            Items(await admin.Http.GetFromJsonAsync<JsonElement>(list)).Single(v => v.GetProperty("vetId").GetInt32() == vetId)
                .GetProperty("takesBookings").GetBoolean().Should().BeFalse(list);
        }

        (await owner.Http.GetAsync(slotsUrl)).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var refused = await Book(slots[1]);
        refused.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await refused.Content.ReadAsStringAsync()).Should().Contain("no longer taking bookings");
        (await WalletAsync(owner, ownerId)).Should().Be(1500, "only the first visit was paid");

        // The profile still opens (past visits link to it), and the admin finds the paid visit and refunds it.
        (await owner.Http.GetAsync($"/api/vets/{vetId}/details")).StatusCode.Should().Be(HttpStatusCode.OK);
        var left = Items(await admin.Http.GetFromJsonAsync<JsonElement>($"/api/appointments/vet?vetId={vetId}&when=upcoming")).ToList();
        left.Should().ContainSingle();
        (await admin.Http.PatchAsJsonAsync($"/api/appointments/vet/{left[0].GetProperty("vetAppointmentId").GetInt32()}/status", new { status = "Cancelled" }))
            .StatusCode.Should().Be(HttpStatusCode.OK);
        (await WalletAsync(owner, ownerId)).Should().Be(2000);

        (await admin.Http.PatchAsJsonAsync(staffUrl, new { isActive = true })).EnsureSuccessStatusCode();
        (await Book(slots[1])).StatusCode.Should().Be(HttpStatusCode.Created, "reactivated");
    }

    [PostgresFact]
    public async Task A_closed_lab_gets_no_new_visits_but_finishes_or_refunds_those_paid_for()
    {
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        var (owner, ownerId, petId) = await NewOwnerAsync(50_000);
        var created = await admin.Http.PostAsJsonAsync("/api/labs", new
        {
            labName = "Closing Lab", specialization = "Blood tests", labAddress = "1 Mall Road", contactNumber = "+92 42 7770001", discount = 0,
        });
        var labId = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("labId").GetInt32();
        var testId = (await owner.Http.GetFromJsonAsync<JsonElement>($"/api/labs/{labId}/tests"))[0].GetProperty("labTestId").GetInt32();
        var booked = await BookAsync(owner, ownerId, petId, labId, testId);
        booked.StatusCode.Should().Be(HttpStatusCode.Created);
        var visitId = (await booked.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("labAppointmentId").GetInt32();
        var technician = await NewStaffAsync(admin, "LabTechnician", labId);
        (await technician.Http.PatchAsJsonAsync($"/api/labs/{labId}", new { isActive = false })).StatusCode.Should().Be(HttpStatusCode.Forbidden);

        var closed = await admin.Http.PatchAsJsonAsync($"/api/labs/{labId}", new { isActive = false });
        (await closed.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("upcomingVisits").GetInt32().Should().Be(1);

        foreach (var list in new[] { "/api/labs?pageSize=100", "/api/labs/search?term=closing", "/api/labs/with-ratings", "/api/labs/top-rated?count=50" })
        {
            Items(await owner.Http.GetFromJsonAsync<JsonElement>(list)).Select(l => l.GetProperty("labId").GetInt32()).Should().NotContain(labId, list);
        }

        Items(await admin.Http.GetFromJsonAsync<JsonElement>("/api/labs/search?term=closing")).Should().ContainSingle();
        var refused = await BookAsync(owner, ownerId, petId, labId, testId);
        refused.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await refused.Content.ReadAsStringAsync()).Should().Contain("Closing Lab is closed");

        // The one already paid for is still the lab's to answer, and declining it gives the money back.
        (await owner.Http.GetAsync($"/api/labs/{labId}")).StatusCode.Should().Be(HttpStatusCode.OK);
        (await WalletAsync(owner, ownerId)).Should().BeLessThan(50_000);
        (await technician.Http.PatchAsJsonAsync($"/api/appointments/lab/{visitId}/status", new { status = "Rejected" })).StatusCode.Should().Be(HttpStatusCode.OK);
        (await WalletAsync(owner, ownerId)).Should().Be(50_000);

        (await admin.Http.PatchAsJsonAsync($"/api/labs/{labId}", new { isActive = true })).EnsureSuccessStatusCode();
        (await BookAsync(owner, ownerId, petId, labId, testId)).StatusCode.Should().Be(HttpStatusCode.Created, "reopened");
    }

    [PostgresFact]
    public async Task A_closed_pharmacy_gets_no_new_orders_but_delivers_those_paid_for()
    {
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        var (owner, ownerId, _) = await NewOwnerAsync(50_000);
        var created = await admin.Http.PostAsJsonAsync("/api/stores", new
        {
            storeName = "Closing Pharmacy", storeAddress = "1 Mall Road", contactNumber = "+92 42 7770002", openingTime = "09:00", closingTime = "21:00",
        });
        var storeId = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("storeId").GetInt32();
        var manager = await NewStaffAsync(admin, "StoreManager", storeId);
        var medicineId = (await manager.Http.GetFromJsonAsync<JsonElement>($"/api/stores/{storeId}/medicines-to-add"))[0].GetProperty("medicineId").GetInt32();
        (await PutStockAsync(manager, storeId, medicineId, quantity: 10, expected: null, price: 100)).EnsureSuccessStatusCode();
        Task<HttpResponseMessage> Order() => owner.Http.PostAsJsonAsync("/api/orders",
            new { petOwnerId = ownerId, storeId, deliveryAddress = "1 Mall Road", items = new[] { new { medicineId, quantity = 1 } } });
        var placed = await Order();
        placed.StatusCode.Should().Be(HttpStatusCode.Created);
        var orderId = (await placed.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("medicineOrderId").GetInt32();

        (await admin.Http.PatchAsJsonAsync($"/api/stores/{storeId}", new { isActive = false })).EnsureSuccessStatusCode();
        (await admin.Http.GetFromJsonAsync<JsonElement>($"/api/stores/{storeId}/inventory")).GetProperty("openOrders").GetInt32().Should().Be(1);
        foreach (var list in new[] { "/api/stores?pageSize=100", "/api/stores/search?term=closing", $"/api/stores/with-medicine/{medicineId}", "/api/stores/open" })
        {
            Items(await owner.Http.GetFromJsonAsync<JsonElement>(list)).Select(s => s.GetProperty("storeId").GetInt32()).Should().NotContain(storeId, list);
        }

        var refused = await Order();
        refused.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await refused.Content.ReadAsStringAsync()).Should().Contain("Closing Pharmacy is closed");
        (await WalletAsync(owner, ownerId)).Should().Be(49_900, "only the first order was paid");
        foreach (var status in new[] { "Confirmed", "Dispatched", "Delivered" })
        {
            (await manager.Http.PatchAsJsonAsync($"/api/orders/{orderId}/status", new { status })).StatusCode.Should().Be(HttpStatusCode.OK, status);
        }

        (await admin.Http.PatchAsJsonAsync($"/api/stores/{storeId}", new { isActive = true })).EnsureSuccessStatusCode();
        (await Order()).StatusCode.Should().Be(HttpStatusCode.Created, "reopened");
    }

    [PostgresFact]
    public async Task A_vet_cannot_filter_their_way_to_a_colleagues_appointments()
    {
        var vet = await _api.SignInAsync("vet1@demo.olavet.local");
        var mine = vet.Id("vetId")!.Value;

        (await vet.Http.GetAsync($"/api/appointments/vet?vetId={mine + 1}")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        Items(await vet.Http.GetFromJsonAsync<JsonElement>("/api/appointments/vet?pageSize=100"))
            .Should().OnlyContain(a => a.GetProperty("vetId").GetInt32() == mine);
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

    private async Task<SignedInClient> NewStaffAsync(SignedInClient admin, string role, int entityId)
    {
        var email = $"staff-{Guid.NewGuid():N}@integration.test";
        (await admin.Http.PostAsJsonAsync("/api/auth/create-staff-account", new
        {
            email, password = PostgresDatabase.Password, firstName = "New", lastName = "Colleague", role, entityId,
        })).EnsureSuccessStatusCode();
        return await _api.SignInAsync(email);
    }

    private static IEnumerable<JsonElement> Items(JsonElement json) =>
        json.ValueKind == JsonValueKind.Array ? json.EnumerateArray() : json.GetProperty("items").EnumerateArray();

    private static async Task<decimal> WalletAsync(SignedInClient owner, int ownerId) =>
        (await owner.Http.GetFromJsonAsync<JsonElement>($"/api/petowners/{ownerId}")).GetProperty("wallet").GetDecimal();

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

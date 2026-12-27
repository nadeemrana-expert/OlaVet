using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Integration;

/// <summary>
/// What only a real database can show: races decided by PostgreSQL's unique indexes and row versions (xmin),
/// transactions that roll back as a whole, and files stored as bytea.
/// </summary>
[Collection(SeededPostgres.Name)]
public sealed class ConcurrencyAndStorageTests(SeededPostgresDatabase database) : IAsyncLifetime
{
    private PostgresApiFactory _api = null!;
    private SignedInClient _admin = null!;

    public async Task InitializeAsync()
    {
        _api = new PostgresApiFactory(database);
        if (PostgresServer.Unavailable is null)
        {
            _admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        }
    }

    public async Task DisposeAsync() => await _api.DisposeAsync();

    [PostgresFact]
    public async Task TwoOwnersRacingForOneSlot_OneGetsIt_TheOtherIsTold()
    {
        var (vetId, fee, slot) = await FreeSlotAsync();
        var ann = await NewOwnerAsync(fee);
        var bob = await NewOwnerAsync(fee);

        var responses = await Task.WhenAll(BookAsync(ann, vetId, slot), BookAsync(bob, vetId, slot));

        responses.Select(r => r.StatusCode).Should().BeEquivalentTo([HttpStatusCode.Created, HttpStatusCode.Conflict]);
        await using var db = database.CreateContext();
        (await db.VetAppointments.CountAsync(a => a.VetId == vetId && a.AppointmentDateTime == slot.UtcDateTime))
            .Should().Be(1);
        // The loser paid nothing: its whole booking transaction rolled back, payment included.
        var loser = responses[0].StatusCode == HttpStatusCode.Conflict ? ann : bob;
        (await WalletAsync(loser.OwnerId)).Should().Be(fee);
    }

    [PostgresFact]
    public async Task TwoBookingsAtOnce_CanNotSpendTheSameMoneyTwice()
    {
        var (vetA, feeA, slotA) = await FreeSlotAsync();
        var (vetB, feeB, slotB) = await FreeSlotAsync(exceptVet: vetA);
        // Enough for either booking, not for both.
        var owner = await NewOwnerAsync(Math.Max(feeA, feeB));

        var responses = await Task.WhenAll(BookAsync(owner, vetA, slotA), BookAsync(owner, vetB, slotB));

        var won = responses.Count(r => r.StatusCode == HttpStatusCode.Created);
        won.Should().Be(1, "the second payment must see the first one's deduction: {0}",
            string.Join(" / ", await Task.WhenAll(responses.Select(r => r.Content.ReadAsStringAsync()))));
        var paid = responses[0].StatusCode == HttpStatusCode.Created ? feeA : feeB;

        await using var db = database.CreateContext();
        var wallet = await WalletAsync(owner.OwnerId);
        wallet.Should().Be(Math.Max(feeA, feeB) - paid);
        (await db.WalletTransactions.Where(t => t.PetOwnerId == owner.OwnerId).SumAsync(t => t.Amount))
            .Should().Be(wallet, "the ledger and the balance always agree");
    }

    [PostgresFact]
    public async Task TwoOrdersForTheLastUnit_OnlyOneGetsIt()
    {
        int storeId, medicineId;
        decimal price;
        await using (var db = database.CreateContext())
        {
            var item = await db.Inventories.Include(i => i.Medicine)
                .Where(i => i.Quantity > 0).OrderBy(i => i.InventoryId).FirstAsync();
            item.Quantity = 1;
            await db.SaveChangesAsync();
            (storeId, medicineId, price) = (item.StoreId, item.MedicineId, item.Medicine.Price);
        }

        var ann = await NewOwnerAsync(price);
        var bob = await NewOwnerAsync(price);
        var order = (Owner owner) => owner.Http.PostAsJsonAsync("/api/orders",
            new { petOwnerId = owner.OwnerId, storeId, items = new[] { new { medicineId, quantity = 1 } } });

        var responses = await Task.WhenAll(order(ann), order(bob));

        responses.Count(r => r.StatusCode == HttpStatusCode.Created).Should().Be(1);
        await using var check = database.CreateContext();
        (await check.Inventories.SingleAsync(i => i.StoreId == storeId && i.MedicineId == medicineId)).Quantity
            .Should().Be(0, "stock never goes below zero");
    }

    [PostgresFact]
    public async Task AnAttachment_IsStoredAsBytes_AndGoesWithItsRecord()
    {
        var owner = await NewOwnerAsync(0);
        var created = await owner.Http.PostAsJsonAsync("/api/medical-records",
            new { petId = owner.PetId, recordType = "Vaccination", diagnosis = "Rabies booster" });
        var recordId = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("recordId").GetInt32();

        var pdf = TestFiles.Pdf(new string('x', 200_000)); // big enough to leave the page and use TOAST
        var file = new ByteArrayContent(pdf);
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        (await owner.Http.PutAsync($"/api/medical-records/{recordId}/attachment",
            new MultipartFormDataContent { { file, "file", "card.pdf" } })).StatusCode.Should().Be(HttpStatusCode.OK);

        (await owner.Http.GetByteArrayAsync($"/api/medical-records/{recordId}/attachment")).Should().Equal(pdf);

        (await owner.Http.DeleteAsync($"/api/medical-records/{recordId}")).StatusCode.Should().Be(HttpStatusCode.NoContent);
        await using var db = database.CreateContext();
        (await db.StoredFiles.CountAsync(f => f.FileName == "card.pdf" && f.UploadedByUserId == owner.UserId))
            .Should().Be(0, "deleting the record deletes its file");
        (await db.StoredFileContents.CountAsync(c => !db.StoredFiles.Any(f => f.StoredFileId == c.StoredFileId)))
            .Should().Be(0, "no orphaned file contents");
    }

    // ── Helpers ───────────────────────────────────────────

    private sealed record Owner(HttpClient Http, int OwnerId, int UserId, int PetId);

    /// <summary>A newly registered owner with one pet and exactly <paramref name="funds"/> in the wallet.</summary>
    private async Task<Owner> NewOwnerAsync(decimal funds)
    {
        var client = _api.CreateClient(new() { BaseAddress = new Uri("https://localhost"), HandleCookies = false });
        var registered = await client.PostAsJsonAsync("/api/auth/register", new
        {
            email = $"race-{Guid.NewGuid():N}@integration.test",
            password = PostgresDatabase.Password, confirmPassword = PostgresDatabase.Password,
            firstName = "Race", lastName = "Owner", gdprConsent = true,
        });
        registered.EnsureSuccessStatusCode();
        var session = await registered.Content.ReadFromJsonAsync<JsonElement>();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", session.GetProperty("accessToken").GetString());
        var ownerId = session.GetProperty("petOwnerId").GetInt32();

        var pet = await (await client.PostAsJsonAsync("/api/pets", new { petOwnerId = ownerId, name = "Rex", species = "Dog" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        if (funds > 0)
        {
            (await _admin.Http.PostAsJsonAsync($"/api/petowners/{ownerId}/add-funds", new { amount = funds, reference = "Test" }))
                .EnsureSuccessStatusCode();
        }

        return new Owner(client, ownerId, session.GetProperty("userId").GetInt32(), pet.GetProperty("petId").GetInt32());
    }

    private static Task<HttpResponseMessage> BookAsync(Owner owner, int vetId, DateTimeOffset slot) =>
        owner.Http.PostAsJsonAsync("/api/appointments/vet", new
        {
            petId = owner.PetId, petOwnerId = owner.OwnerId, vetId, appointmentType = "Clinic",
            appointmentDateTime = slot,
        });

    /// <summary>A vet and a slot of theirs that no one has booked, from the API's own free-slot list.</summary>
    private async Task<(int VetId, decimal Fee, DateTimeOffset Slot)> FreeSlotAsync(int? exceptVet = null)
    {
        await using var db = database.CreateContext();
        var vets = await db.Vets.Where(v => v.IsActive && v.Fee > 0 && v.VetId != exceptVet).OrderBy(v => v.VetId)
            .Select(v => new { v.VetId, v.Fee }).ToListAsync();
        foreach (var vet in vets)
        {
            for (var days = 2; days <= 30; days++)
            {
                var date = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(days)).ToString("yyyy-MM-dd");
                var slots = await _admin.Http.GetFromJsonAsync<JsonElement>(
                    $"/api/appointments/vet/available-slots?vetId={vet.VetId}&date={date}");
                foreach (var s in slots.EnumerateArray())
                {
                    if (s.GetProperty("isAvailable").GetBoolean())
                    {
                        return (vet.VetId, vet.Fee, s.GetProperty("startTime").GetDateTimeOffset());
                    }
                }
            }
        }

        throw new InvalidOperationException("The demo data has no vet with a free slot in the next month.");
    }

    private async Task<decimal> WalletAsync(int ownerId)
    {
        await using var db = database.CreateContext();
        return await db.PetOwners.Where(o => o.PetOwnerId == ownerId).Select(o => o.Wallet).SingleAsync();
    }
}

using System.Net;
using FluentAssertions;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace OlaVet.Tests.Integration;

/// <summary>
/// Every GET endpoint, called on PostgreSQL with the demo data, as each role. The in-memory provider runs LINQ
/// in .NET, so a query PostgreSQL can't translate passes the unit tests and fails in production with a 500 (the
/// species-distribution chart did, once). These tests run each query for real.
/// </summary>
[Collection(SeededPostgres.Name)]
public sealed class ReadEndpointTests(SeededPostgresDatabase database) : IAsyncLifetime
{
    private PostgresApiFactory _api = null!;
    private Ids _ids = null!;

    public async Task InitializeAsync()
    {
        _api = new PostgresApiFactory(database);
        if (PostgresServer.Unavailable is null)
        {
            _ids = await Ids.FindAsync(database);
        }
    }

    public async Task DisposeAsync() => await _api.DisposeAsync();

    /// <summary>The route template of every GET endpoint and a URL that fills it with real ids.</summary>
    private static IEnumerable<(string Template, string Url)> Endpoints(Ids i)
    {
        var day = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)).ToString("yyyy-MM-dd");
        var when = Uri.EscapeDataString(DateTimeOffset.UtcNow.AddDays(1).ToString("O"));
        return
        [
            ("api/appointments/vet", "/api/appointments/vet?when=upcoming&status=Pending&search=a"),
            ("api/appointments/vet", "/api/appointments/vet?when=history"),
            ("api/appointments/vet", "/api/appointments/vet?when=fromToday"),
            ("api/appointments/vet/{id:int}", $"/api/appointments/vet/{i.VetAppointment}"),
            ("api/appointments/vet/owner/{ownerId:int}", $"/api/appointments/vet/owner/{i.Owner}"),
            ("api/appointments/vet/schedule", $"/api/appointments/vet/schedule?vetId={i.Vet}&date={day}"),
            ("api/appointments/vet/upcoming", "/api/appointments/vet/upcoming?days=30"),
            ("api/appointments/vet/pet/{petId:int}/history", $"/api/appointments/vet/pet/{i.Pet}/history"),
            ("api/appointments/vet/available-slots", $"/api/appointments/vet/available-slots?vetId={i.Vet}&date={day}"),
            ("api/appointments/lab", "/api/appointments/lab?when=upcoming&status=Pending&search=a"),
            ("api/appointments/lab", "/api/appointments/lab?when=history"),
            ("api/appointments/lab", "/api/appointments/lab?when=fromToday"),
            ("api/appointments/lab/{id:int}", $"/api/appointments/lab/{i.LabAppointment}"),
            ("api/appointments/lab/owner/{ownerId:int}", $"/api/appointments/lab/owner/{i.Owner}"),
            ("api/appointments/lab/upcoming", "/api/appointments/lab/upcoming?days=30"),
            ("api/appointments/lab/{id:int}/tests/{testId:int}/result-file",
                $"/api/appointments/lab/{i.LabAppointment}/tests/{i.LabAppointmentTest}/result-file"),
            ("api/Auth/me", "/api/auth/me"),
            ("api/dashboard/stats", "/api/dashboard/stats"),
            ("api/dashboard/payments", "/api/dashboard/payments"),
            ("api/dashboard/recent-reviews", "/api/dashboard/recent-reviews"),
            ("api/dashboard/appointments", "/api/dashboard/appointments"),
            ("api/dashboard/top-performers", "/api/dashboard/top-performers"),
            ("api/dashboard/species-distribution", "/api/dashboard/species-distribution"),
            ("api/dashboard/revenue-trend", "/api/dashboard/revenue-trend?days=30"),
            ("api/Labs", "/api/labs"),
            ("api/Labs/{id:int}", $"/api/labs/{i.Lab}"),
            ("api/Labs/{id:int}/appointments", $"/api/labs/{i.Lab}/appointments"),
            ("api/Labs/with-ratings", "/api/labs/with-ratings"),
            ("api/Labs/top-rated", "/api/labs/top-rated"),
            ("api/Labs/search", "/api/labs/search?term=a"),
            ("api/Labs/specialization/{specialization}", "/api/labs/specialization/Pathology"),
            ("api/Labs/tests", "/api/labs/tests"),
            ("api/Labs/{id:int}/tests", $"/api/labs/{i.Lab}/tests"),
            ("api/Labs/{id:int}/test-settings", $"/api/labs/{i.Lab}/test-settings"),
            ("api/Labs/{id:int}/reviews", $"/api/labs/{i.Lab}/reviews"),
            ("api/Labs/{id:int}/rating-distribution", $"/api/labs/{i.Lab}/rating-distribution"),
            ("api/medical-records/pet/{petId:int}", $"/api/medical-records/pet/{i.Pet}"),
            ("api/medical-records/{id:int}", $"/api/medical-records/{i.Record}"),
            ("api/medical-records/{id:int}/attachment", $"/api/medical-records/{i.Record}/attachment"),
            ("api/orders", "/api/orders?open=true&search=a"),
            ("api/orders", "/api/orders?open=false&status=Delivered&search=1"),
            ("api/orders/{id:int}", $"/api/orders/{i.Order}"),
            ("api/orders/owner/{ownerId:int}", $"/api/orders/owner/{i.Owner}"),
            ("api/orders/pending", "/api/orders/pending"),
            ("api/PetOwners", "/api/petowners"),
            ("api/PetOwners/{id:int}", $"/api/petowners/{i.Owner}"),
            ("api/PetOwners/{id:int}/with-pets", $"/api/petowners/{i.Owner}/with-pets"),
            ("api/PetOwners/search", "/api/petowners/search?term=a"),
            ("api/PetOwners/{id:int}/payment-summary", $"/api/petowners/{i.Owner}/payment-summary"),
            ("api/PetOwners/{id:int}/wallet-transactions", $"/api/petowners/{i.Owner}/wallet-transactions"),
            ("api/Pets", "/api/pets"),
            ("api/Pets/{id:int}", $"/api/pets/{i.Pet}"),
            ("api/Pets/{id:int}/with-owner", $"/api/pets/{i.Pet}/with-owner"),
            ("api/Pets/owner/{ownerId:int}", $"/api/pets/owner/{i.Owner}"),
            ("api/Pets/species/{species}", "/api/pets/species/Dog"),
            ("api/Pets/due-for-checkup", "/api/pets/due-for-checkup"),
            ("api/Stores", "/api/stores"),
            ("api/Stores/{id:int}", $"/api/stores/{i.Store}"),
            ("api/Stores/{id:int}/inventory", $"/api/stores/{i.Store}/inventory"),
            ("api/Stores/{id:int}/medicines-to-add", $"/api/stores/{i.Store}/medicines-to-add?search=a"),
            ("api/Stores/with-ratings", "/api/stores/with-ratings"),
            ("api/Stores/top-rated", "/api/stores/top-rated"),
            ("api/Stores/search", "/api/stores/search?term=a"),
            ("api/Stores/with-medicine/{medicineId:int}", $"/api/stores/with-medicine/{i.Medicine}"),
            ("api/Stores/open", "/api/stores/open"),
            ("api/Stores/{id:int}/reviews", $"/api/stores/{i.Store}/reviews"),
            ("api/staff", "/api/staff"),
            ("api/catalogue/medicines", "/api/catalogue/medicines?search=a&includeRetired=true"),
            ("api/catalogue/medicines/{id:int}", $"/api/catalogue/medicines/{i.Medicine}"),
            ("api/catalogue/medicine-types", "/api/catalogue/medicine-types"),
            ("api/catalogue/lab-tests", "/api/catalogue/lab-tests?search=a"),
            ("api/catalogue/lab-tests/{id:int}", "/api/catalogue/lab-tests/1"),
            ("api/Vets", "/api/vets?search=a&specialization=Surgery&sort=rating"),
            ("api/Vets", "/api/vets?sort=fee"),
            ("api/Vets", "/api/vets?sort=experience"),
            ("api/Vets/specializations", "/api/vets/specializations"),
            ("api/Vets/{id:int}", $"/api/vets/{i.Vet}"),
            ("api/Vets/{id:int}/details", $"/api/vets/{i.Vet}/details"),
            ("api/Vets/with-ratings", "/api/vets/with-ratings"),
            ("api/Vets/top-rated", "/api/vets/top-rated"),
            ("api/Vets/search", "/api/vets/search?term=a"),
            ("api/Vets/specialization/{specialization}", "/api/vets/specialization/Surgery"),
            ("api/Vets/available", $"/api/vets/available?dateTime={when}"),
            ("api/Vets/{id:int}/reviews", $"/api/vets/{i.Vet}/reviews"),
            ("api/Vets/{id:int}/rating-distribution", $"/api/vets/{i.Vet}/rating-distribution"),
        ];
    }

    /// <summary>Downloads answer 404 when the seeded record simply has no file.</summary>
    private static bool IsDownload(string template) => template.EndsWith("/attachment") || template.EndsWith("/result-file");

    [PostgresFact]
    public void TheList_CoversEveryGetEndpoint()
    {
        var listed = Endpoints(new Ids()).Select(e => e.Template).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var actual = _api.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Where(e => e.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods.Contains("GET") == true)
            .Select(e => e.RoutePattern.RawText!.TrimStart('/'))
            .Where(t => t.StartsWith("api/", StringComparison.OrdinalIgnoreCase))
            .ToList();

        actual.Where(t => !listed.Contains(t)).Should().BeEmpty("a new GET endpoint should be added to Endpoints() above");
    }

    [PostgresFact]
    public async Task AnAdmin_GetsAnAnswerFromEveryEndpoint()
    {
        // Admins pass every permission and scope check, so each request reaches its query.
        var admin = await _api.SignInAsync(PostgresDatabase.AdminEmail);
        var failures = new List<string>();
        foreach (var (template, url) in Endpoints(_ids))
        {
            var response = await admin.Http.GetAsync(url);
            var ok = response.IsSuccessStatusCode || (IsDownload(template) && response.StatusCode == HttpStatusCode.NotFound);
            if (!ok)
            {
                failures.Add($"{(int)response.StatusCode} GET {url}: {await response.Content.ReadAsStringAsync()}");
            }
        }

        failures.Should().BeEmpty();
    }

    [PostgresFact]
    public async Task NoRole_EverGetsAServerError()
    {
        // Each role sees its own records, so its queries take their scoped paths (owner, vet, lab, store).
        var accounts = new[]
        {
            "owner1@demo.olavet.local", "vet1@demo.olavet.local", "lab1@demo.olavet.local", "store1@demo.olavet.local",
        };
        var failures = new List<string>();
        foreach (var email in accounts)
        {
            var user = await _api.SignInAsync(email);
            foreach (var (_, url) in Endpoints(await Ids.FindForAsync(database, user)))
            {
                var response = await user.Http.GetAsync(url);
                if ((int)response.StatusCode >= 500)
                {
                    failures.Add($"{email}: {(int)response.StatusCode} GET {url}");
                }
            }
        }

        failures.Should().BeEmpty();
    }

    /// <summary>Real ids from the seeded data, for filling in routes.</summary>
    private sealed record Ids(
        int Owner = 1, int Pet = 1, int Vet = 1, int Lab = 1, int Store = 1, int Medicine = 1,
        int VetAppointment = 1, int LabAppointment = 1, int LabAppointmentTest = 1, int Record = 1, int Order = 1)
    {
        public static Task<Ids> FindAsync(PostgresDatabase database) => FindForAsync(database, user: null);

        /// <summary>Ids of the user's own records where they have some, so scoped queries return rows.</summary>
        public static async Task<Ids> FindForAsync(PostgresDatabase database, SignedInClient? user)
        {
            await using var db = database.CreateContext();
            int? ownerId = user?.Id("petOwnerId"), vetId = user?.Id("vetId"), labId = user?.Id("labId"), storeId = user?.Id("storeId");

            var vetAppointment = await db.VetAppointments
                .Where(a => (ownerId == null || a.PetOwnerId == ownerId) && (vetId == null || a.VetId == vetId))
                .OrderBy(a => a.VetAppointmentId).FirstAsync();
            var labTest = await db.LabAppointmentTests
                .Where(t => (ownerId == null || t.LabAppointment.PetOwnerId == ownerId) && (labId == null || t.LabAppointment.LabId == labId))
                .OrderBy(t => t.LabAppointmentTestId).FirstAsync();
            var order = await db.MedicineOrders
                .Where(o => (ownerId == null || o.PetOwnerId == ownerId) && (storeId == null || o.StoreId == storeId))
                .OrderBy(o => o.MedicineOrderId).FirstAsync();
            var petId = vetAppointment.PetId;

            return new Ids(
                Owner: ownerId ?? vetAppointment.PetOwnerId,
                Pet: petId,
                Vet: vetId ?? vetAppointment.VetId,
                Lab: labId ?? await db.LabAppointments.Where(a => a.LabAppointmentId == labTest.LabAppointmentId).Select(a => a.LabId).FirstAsync(),
                Store: storeId ?? order.StoreId,
                Medicine: await db.Inventories.Where(i => i.StoreId == (storeId ?? order.StoreId)).Select(i => i.MedicineId).FirstAsync(),
                VetAppointment: vetAppointment.VetAppointmentId,
                LabAppointment: labTest.LabAppointmentId,
                LabAppointmentTest: labTest.LabAppointmentTestId,
                Record: await db.MedicalRecords.Where(r => r.PetId == petId).Select(r => (int?)r.RecordId).FirstOrDefaultAsync()
                        ?? await db.MedicalRecords.Select(r => r.RecordId).FirstAsync(),
                Order: order.MedicineOrderId);
        }
    }
}

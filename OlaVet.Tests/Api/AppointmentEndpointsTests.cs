using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;

namespace OlaVet.Tests.Api;

/// <summary>Booking and the dashboard over HTTP: query binding, the services, problem details and JSON shapes.</summary>
public class AppointmentEndpointsTests : IClassFixture<AuthApiFactory>
{
    private readonly AuthApiFactory _factory;

    public AppointmentEndpointsTests(AuthApiFactory factory) => _factory = factory.EnsureDatabase();

    [Fact]
    public async Task AnOwner_BooksAFreeSlot_AndCannotDoubleBookIt()
    {
        var (client, ownerId) = await _factory.SignUpOwnerAsync();
        var pet = await (await client.PostAsJsonAsync("/api/pets", new { petOwnerId = ownerId, name = "Rex", species = "Dog" }))
            .Content.ReadFromJsonAsync<JsonElement>();

        // A vet who works all day, every day of next week (in the clinic's time zone).
        var vet = new Vet { VetName = $"Dr {Guid.NewGuid():N}", ContactNumber = "1", Fee = 1500 };
        foreach (var day in Enum.GetValues<DayOfWeek>())
        {
            vet.Availabilities.Add(new VetAvailability { DayOfWeek = day, StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(17, 0) });
        }
        _factory.Seed(db =>
        {
            db.Vets.Add(vet);
            db.PetOwners.Find(ownerId)!.TopUp(5000, "Test top-up", DateTime.UtcNow);
        });
        var date = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(7);

        var slots = await client.GetFromJsonAsync<JsonElement>($"/api/appointments/vet/available-slots?vetId={vet.VetId}&date={date:yyyy-MM-dd}");
        slots.GetArrayLength().Should().Be(16, "09:00-17:00 in 30-minute slots");
        var first = slots[0].GetProperty("startTime").GetString()!;
        first.Should().EndWith("Z", "instants are sent as UTC");

        var booking = new { petId = pet.GetProperty("petId").GetInt32(), petOwnerId = ownerId, vetId = vet.VetId, appointmentType = "Video", appointmentDateTime = first };
        var created = await client.PostAsJsonAsync("/api/appointments/vet", booking);
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        var appointment = await created.Content.ReadFromJsonAsync<JsonElement>();
        appointment.GetProperty("ownerName").GetString().Should().Be("Pat Owner");
        appointment.GetProperty("appointmentType").GetString().Should().Be("Video");

        var again = await client.PostAsJsonAsync("/api/appointments/vet", booking);
        again.StatusCode.Should().Be(HttpStatusCode.Conflict);
        again.Content.Headers.ContentType?.MediaType.Should().Be("application/problem+json");

        var mine = await client.GetFromJsonAsync<JsonElement>("/api/appointments/vet");
        mine.GetProperty("totalCount").GetInt32().Should().Be(1, "owners get the paged shape too");

        // The owner can't confirm their own booking, but can cancel it, and gets the fee back.
        var id = appointment.GetProperty("vetAppointmentId").GetInt32();
        (await client.PatchAsJsonAsync($"/api/appointments/vet/{id}/status", new { status = "Confirmed" }))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
        var cancelled = await client.PatchAsJsonAsync($"/api/appointments/vet/{id}/status", new { status = "Cancelled", notes = "Feeling better" });
        cancelled.StatusCode.Should().Be(HttpStatusCode.OK);
        (await cancelled.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("payment").GetProperty("refundedAt").GetString().Should().NotBeNull();

        var ledger = await client.GetFromJsonAsync<JsonElement>($"/api/petowners/{ownerId}/wallet-transactions");
        ledger.GetProperty("items").EnumerateArray().Select(t => t.GetProperty("type").GetString())
            .Should().Equal("Refund", "Payment", "TopUp");
        ledger.GetProperty("items")[0].GetProperty("balanceAfter").GetDecimal().Should().Be(5000);
    }

    [Fact]
    public async Task ScheduleWithoutADate_IsABadRequest_NotAServerError()
    {
        var (client, _) = await _factory.SignUpOwnerAsync();

        var response = await client.GetAsync("/api/appointments/vet/available-slots?vetId=1");

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task DashboardStats_AreAFlatObjectForTheRole()
    {
        var (client, _) = await _factory.SignUpOwnerAsync();

        var stats = await client.GetFromJsonAsync<JsonElement>("/api/dashboard/stats");

        stats.GetProperty("role").GetString().Should().Be("PetOwner");
        stats.GetProperty("pets").GetInt32().Should().Be(0);
        stats.TryGetProperty("$type", out _).Should().BeFalse("no type discriminator is sent");
    }

    [Fact]
    public async Task AnOwner_ReviewsACompletedAppointment_AndTheVetsReviewsShowIt()
    {
        var (client, ownerId) = await _factory.SignUpOwnerAsync();
        var vet = new Vet { VetName = $"Dr {Guid.NewGuid():N}", ContactNumber = "1" };
        var appointment = new VetAppointment
        {
            Vet = vet, PetOwnerId = ownerId, Status = AppointmentStatus.Completed,
            Pet = new Pet { Name = "Rex", Species = "Dog", PetOwnerId = ownerId }, AppointmentDateTime = DateTime.UtcNow.AddDays(-1),
        };
        _factory.Seed(db => db.VetAppointments.Add(appointment));

        var created = await client.PostAsJsonAsync($"/api/appointments/vet/{appointment.VetAppointmentId}/review", new { rating = 5, comments = "Great" });
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        (await client.PostAsJsonAsync($"/api/appointments/vet/{appointment.VetAppointmentId}/review", new { rating = 9 }))
            .StatusCode.Should().Be(HttpStatusCode.BadRequest, "ratings are 1-5");

        var reviews = await client.GetFromJsonAsync<JsonElement>($"/api/vets/{vet.VetId}/reviews");
        reviews[0].GetProperty("comments").GetString().Should().Be("Great");
        reviews[0].GetProperty("ownerName").GetString().Should().Be("Pat Owner");
    }

    [Fact]
    public void AvailabilityTimes_BindFromHoursAndMinutes()
    {
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web) { Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() } };

        var window = JsonSerializer.Deserialize<OlaVet.Application.DTOs.Vet.AvailabilityWindowDto>(
            """{"dayOfWeek":"Monday","startTime":"09:00","endTime":"17:30","slotDurationMinutes":20}""", options)!;

        window.Should().BeEquivalentTo(new { DayOfWeek = DayOfWeek.Monday, StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(17, 30) });
    }
}

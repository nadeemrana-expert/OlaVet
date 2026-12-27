using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Api;

/// <summary>Medical records and their attachments over HTTP: multipart binding, download headers and access.</summary>
public class MedicalRecordEndpointsTests : IClassFixture<AuthApiFactory>
{
    private readonly AuthApiFactory _factory;

    public MedicalRecordEndpointsTests(AuthApiFactory factory) => _factory = factory.EnsureDatabase();

    private static MultipartFormDataContent Form(byte[] content, string fileName, string claimedType = "application/pdf")
    {
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue(claimedType);
        return new MultipartFormDataContent { { file, "file", fileName } };
    }

    [Fact]
    public async Task AnOwner_AttachesAFile_AndDownloadsItAsAPrivateAttachment()
    {
        var (client, ownerId) = await _factory.SignUpOwnerAsync();
        var pet = await (await client.PostAsJsonAsync("/api/pets", new { petOwnerId = ownerId, name = "Rex", species = "Dog" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        var petId = pet.GetProperty("petId").GetInt32();

        var created = await client.PostAsJsonAsync("/api/medical-records",
            new { petId, recordType = "Vaccination", diagnosis = "Rabies booster" });
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        var recordId = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("recordId").GetInt32();

        // The client's Content-Type claim is ignored: the type comes from the bytes.
        var uploaded = await client.PutAsync($"/api/medical-records/{recordId}/attachment", Form(TestFiles.Pdf(), "card.pdf", "text/html"));
        uploaded.StatusCode.Should().Be(HttpStatusCode.OK);
        (await uploaded.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("attachment").GetProperty("contentType").GetString()
            .Should().Be("application/pdf");

        var download = await client.GetAsync($"/api/medical-records/{recordId}/attachment");
        download.StatusCode.Should().Be(HttpStatusCode.OK);
        download.Content.Headers.ContentType!.MediaType.Should().Be("application/pdf");
        download.Content.Headers.ContentDisposition!.DispositionType.Should().Be("attachment");
        download.Content.Headers.ContentDisposition.FileName.Should().Be("card.pdf");
        download.Headers.CacheControl!.NoStore.Should().BeTrue();
        (await download.Content.ReadAsByteArrayAsync()).Should().Equal(TestFiles.Pdf());

        var history = await client.GetFromJsonAsync<JsonElement>($"/api/medical-records/pet/{petId}");
        history.EnumerateArray().Single().GetProperty("canEdit").GetBoolean().Should().BeTrue();

        // Someone else can't find it at all.
        var (stranger, _) = await _factory.SignUpOwnerAsync();
        (await stranger.GetAsync($"/api/medical-records/{recordId}/attachment")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await stranger.GetAsync($"/api/medical-records/pet/{petId}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task BadUploads_AreRefused()
    {
        var (client, ownerId) = await _factory.SignUpOwnerAsync();
        var pet = await (await client.PostAsJsonAsync("/api/pets", new { petOwnerId = ownerId, name = "Tom", species = "Cat" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        var record = await (await client.PostAsJsonAsync("/api/medical-records",
            new { petId = pet.GetProperty("petId").GetInt32(), recordType = "Report", treatmentDescription = "Rest" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        var url = $"/api/medical-records/{record.GetProperty("recordId").GetInt32()}/attachment";

        (await client.PutAsync(url, Form("<script>alert(1)</script>"u8.ToArray(), "evil.pdf")))
            .StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await client.PutAsJsonAsync(url, new { file = "x" }))
            .StatusCode.Should().Be(HttpStatusCode.UnsupportedMediaType);
        (await client.PutAsync(url, new MultipartFormDataContent { { new StringContent("x"), "other" } }))
            .StatusCode.Should().Be(HttpStatusCode.BadRequest, "the file field is required");
        (await client.PostAsJsonAsync("/api/medical-records", new { petId = 1, recordType = "Report" }))
            .StatusCode.Should().Be(HttpStatusCode.BadRequest, "a record needs a diagnosis or a treatment");
    }

    [Fact]
    public async Task TheOldUnownedUploadEndpoint_IsGone()
    {
        var (client, _) = await _factory.SignUpOwnerAsync();

        (await client.PostAsync("/api/fileupload", Form(TestFiles.Pdf(), "x.pdf"))).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await client.GetAsync("/api/pets/1/medical-history")).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }
}

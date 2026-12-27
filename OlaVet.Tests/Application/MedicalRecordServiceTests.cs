using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.MedicalRecord;
using OlaVet.Application.Services.Implementations;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Repositories;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Application;

/// <summary>Who may read, write and change a pet's medical records and their attachments.</summary>
public sealed class MedicalRecordServiceTests : IDisposable
{
    private static readonly DateTimeOffset Now = new(2026, 3, 1, 9, 0, 0, TimeSpan.Zero);

    private readonly OlaVetDbContext _db = new(new DbContextOptionsBuilder<OlaVetDbContext>()
        .UseInMemoryDatabase($"records-{Guid.NewGuid()}").Options);

    private readonly PetOwner _ann = new() { OwnerName = "Ann", Email = "a@x", ContactNumber = "1" };
    private readonly PetOwner _bob = new() { OwnerName = "Bob", Email = "b@x", ContactNumber = "2" };
    private readonly Pet _rex;
    private readonly Vet _ali = new() { VetName = "Dr Ali", ContactNumber = "1" }; // has seen Rex
    private readonly Vet _sara = new() { VetName = "Dr Sara", ContactNumber = "2" }; // hasn't

    public MedicalRecordServiceTests()
    {
        _rex = new Pet { Name = "Rex", Species = "Dog", PetOwner = _ann };
        _db.AddRange(_ann, _bob, _rex, _ali, _sara);
        _db.VetAppointments.Add(new VetAppointment
        {
            Pet = _rex, PetOwner = _ann, Vet = _ali, AppointmentDateTime = Now.UtcDateTime.AddDays(-2), Status = AppointmentStatus.Completed,
        });
        _db.SaveChanges();
    }

    public void Dispose() => _db.Dispose();

    private MedicalRecordService As(FakeCurrentUser user)
    {
        var clock = new FixedClock(Now);
        return new(new UnitOfWork(_db), user, TestFiles.Intake(user, clock), clock, NullLogger<MedicalRecordService>.Instance);
    }

    private FakeCurrentUser Ann => FakeCurrentUser.Owner(_ann.PetOwnerId);
    private FakeCurrentUser Ali => FakeCurrentUser.Vet(_ali.VetId);

    private CreateMedicalRecordDto Record(string diagnosis = "Ear infection") =>
        new() { PetId = _rex.PetId, RecordType = MedicalRecordType.Report, Diagnosis = diagnosis, TreatmentDescription = "Drops" };

    private static UpdateMedicalRecordDto Edit(string diagnosis) =>
        new() { RecordType = MedicalRecordType.Report, RecordDate = Now.UtcDateTime.AddHours(-1), Diagnosis = diagnosis };

    [Fact]
    public async Task AVet_WritesAboutAPatientTheyHaveSeen_AndSignsIt()
    {
        var record = (await As(Ali).CreateAsync(Record())).Data!;

        record.Should().BeEquivalentTo(new
        {
            PetName = "Rex", VetId = _ali.VetId, VetName = "Dr Ali", Diagnosis = "Ear infection",
            RecordDate = Now.UtcDateTime, CanEdit = true,
        });
        (await As(Ann).GetByPetAsync(_rex.PetId)).Data!.Single().CanEdit.Should().BeFalse("the owner didn't write it");
    }

    [Fact]
    public async Task OnlyTheOwner_AnAdmin_OrAVetWhoHasSeenThePet_CanReadOrWrite()
    {
        await As(Ann).CreateAsync(Record());

        (await As(FakeCurrentUser.Admin()).GetByPetAsync(_rex.PetId)).Data.Should().HaveCount(1);
        (await As(Ali).GetByPetAsync(_rex.PetId)).Data.Should().HaveCount(1);

        foreach (var outsider in new[]
                 {
                     FakeCurrentUser.Owner(_bob.PetOwnerId), FakeCurrentUser.Vet(_sara.VetId),
                     FakeCurrentUser.LabTechnician(1), FakeCurrentUser.StoreManager(1),
                 })
        {
            (await As(outsider).GetByPetAsync(_rex.PetId)).ErrorType.Should().Be(ErrorType.NotFound, "the records are private");
            (await As(outsider).CreateAsync(Record())).ErrorType.Should().Be(ErrorType.NotFound);
        }
    }

    [Fact]
    public async Task EachAuthor_EditsOnlyWhatTheyWrote_AndOnlyOwnersRecordsCanBeDeleted()
    {
        var vets = (await As(Ali).CreateAsync(Record("Vet's"))).Data!;
        var owners = (await As(Ann).CreateAsync(Record("Owner's"))).Data!;

        (await As(Ann).UpdateAsync(vets.RecordId, Edit("x"))).ErrorType.Should().Be(ErrorType.Forbidden);
        (await As(Ali).UpdateAsync(owners.RecordId, Edit("x"))).ErrorType.Should().Be(ErrorType.Forbidden);
        var edited = (await As(Ali).UpdateAsync(vets.RecordId, Edit("  Otitis externa "))).Data!;
        edited.Should().BeEquivalentTo(new { Diagnosis = "Otitis externa", UpdatedAt = (DateTime?)Now.UtcDateTime });

        (await As(Ann).DeleteAsync(vets.RecordId)).ErrorType.Should().Be(ErrorType.Forbidden, "a vet's record is corrected, not deleted");
        (await As(Ann).DeleteAsync(owners.RecordId)).IsSuccess.Should().BeTrue();
        (await As(FakeCurrentUser.Admin()).DeleteAsync(vets.RecordId)).IsSuccess.Should().BeTrue();
        _db.MedicalRecords.Should().BeEmpty();
    }

    [Fact]
    public async Task ARecordCantBeDatedInTheFuture()
    {
        var result = await As(Ann).CreateAsync(Record() with { RecordDate = Now.UtcDateTime.AddDays(1) });

        result.ErrorType.Should().Be(ErrorType.Validation);
    }

    [Fact]
    public async Task AnAttachment_IsDownloadedByThoseWhoCanRead_AndReplacingItDeletesTheOldFile()
    {
        var record = (await As(Ali).CreateAsync(Record())).Data!;

        var first = (await As(Ali).SetAttachmentAsync(record.RecordId, TestFiles.Upload(TestFiles.Pdf("first"), "x-ray.pdf"))).Data!;
        first.Attachment.Should().BeEquivalentTo(new { FileName = "x-ray.pdf", ContentType = "application/pdf" });
        await As(Ali).SetAttachmentAsync(record.RecordId, TestFiles.Upload(TestFiles.Pdf("second"), "x-ray-2.pdf"));
        _db.StoredFiles.Should().ContainSingle().Which.FileName.Should().Be("x-ray-2.pdf");

        var download = (await As(Ann).GetAttachmentAsync(record.RecordId)).Data!;
        download.Should().BeEquivalentTo(new { FileName = "x-ray-2.pdf", ContentType = "application/pdf", Content = TestFiles.Pdf("second") });
        (await As(FakeCurrentUser.Owner(_bob.PetOwnerId)).GetAttachmentAsync(record.RecordId)).ErrorType.Should().Be(ErrorType.NotFound);
        (await As(Ann).SetAttachmentAsync(record.RecordId, TestFiles.Upload(TestFiles.Pdf())))
            .ErrorType.Should().Be(ErrorType.Forbidden, "only the author changes the attachment");

        (await As(Ali).RemoveAttachmentAsync(record.RecordId)).IsSuccess.Should().BeTrue();
        _db.StoredFiles.Should().BeEmpty();
        (await As(Ann).GetAttachmentAsync(record.RecordId)).ErrorType.Should().Be(ErrorType.NotFound);
    }

    [Fact]
    public async Task ARejectedFile_LeavesTheRecordAsItWas()
    {
        var record = (await As(Ann).CreateAsync(Record())).Data!;

        var result = await As(Ann).SetAttachmentAsync(record.RecordId, TestFiles.Upload("not a pdf"u8.ToArray(), "notes.pdf"));

        result.ErrorType.Should().Be(ErrorType.Validation);
        _db.StoredFiles.Should().BeEmpty();
    }

    [Fact]
    public async Task DeletingARecord_DeletesItsAttachment()
    {
        var record = (await As(Ann).CreateAsync(Record())).Data!;
        await As(Ann).SetAttachmentAsync(record.RecordId, TestFiles.Upload(TestFiles.Png(), "card.png"));

        (await As(Ann).DeleteAsync(record.RecordId)).IsSuccess.Should().BeTrue();

        _db.StoredFiles.Should().BeEmpty();
    }
}

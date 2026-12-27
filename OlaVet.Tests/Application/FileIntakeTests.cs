using System.Security.Cryptography;
using FluentAssertions;
using OlaVet.Application.Common;
using OlaVet.Tests.TestDoubles;

namespace OlaVet.Tests.Application;

public class FileIntakeTests
{
    private static readonly DateTimeOffset Now = new(2026, 3, 1, 9, 0, 0, TimeSpan.Zero);
    private static readonly FakeCurrentUser Owner = new FakeCurrentUser { UserId = 42 };

    private static Task<Result<OlaVet.Domain.Entities.StoredFile>> Accept(byte[] content, string name, long maxBytes = 1024) =>
        TestFiles.Intake(Owner, new FixedClock(Now), maxBytes).AcceptAsync(TestFiles.Upload(content, name));

    [Fact]
    public async Task APdf_IsAccepted_WithItsTypeTakenFromTheContent_AndAHash()
    {
        var content = TestFiles.Pdf();

        var file = (await Accept(content, "Blood work.PDF")).Data!;

        file.Should().BeEquivalentTo(new
        {
            FileName = "Blood work.PDF", ContentType = "application/pdf", SizeBytes = content.Length,
            UploadedByUserId = 42, UploadedAt = Now.UtcDateTime,
            Sha256 = Convert.ToHexStringLower(SHA256.HashData(content)),
        });
        file.StoredFileId.Version.Should().Be(7, "ids are time-ordered");
        file.Content.Data.Should().Equal(content);
    }

    [Theory]
    [InlineData("script.exe", "MZ\u0090\u0000")]     // not a type we accept, whatever it's called
    [InlineData("scan.pdf", "<html><script>")]       // claims to be a PDF but isn't one
    public async Task ContentThatIsntAnAcceptedType_IsRefused(string name, string content)
    {
        var result = await Accept(System.Text.Encoding.Latin1.GetBytes(content), name);

        result.ErrorType.Should().Be(ErrorType.Validation);
        result.Error.Should().Contain(".pdf, .png, .jpg");
    }

    [Fact]
    public async Task ARealPng_NamedAsAPdf_IsRefused()
    {
        var result = await Accept(TestFiles.Png(), "report.pdf");

        result.Error.Should().Contain("doesn't match its name");
    }

    [Fact]
    public async Task TooLargeOrEmpty_IsRefused()
    {
        (await Accept([.. TestFiles.Pdf(), .. new byte[1024]], "big.pdf")).Error.Should().Contain("larger than");
        (await Accept([], "empty.pdf")).Error.Should().Contain("empty");
    }

    [Theory]
    [InlineData("../../etc/passwd.pdf", "passwd.pdf")]
    [InlineData(@"C:\Users\ann\Desktop\x-ray.pdf", "x-ray.pdf")]
    [InlineData("line\r\nbreak.pdf", "linebreak.pdf")]
    [InlineData(".pdf", "file.pdf")]
    public async Task TheNameLosesAnyFolderAndControlCharacters(string given, string kept) =>
        (await Accept(TestFiles.Pdf(), given)).Data!.FileName.Should().Be(kept);
}

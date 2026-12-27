using System.Text;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Implementations;

namespace OlaVet.Tests.TestDoubles;

/// <summary>Small files that start with the right signature, and a real <see cref="FileIntake"/> to accept them.</summary>
public static class TestFiles
{
    public static byte[] Pdf(string body = "report") => Encoding.ASCII.GetBytes($"%PDF-1.7\n{body}\n%%EOF");

    public static byte[] Png() => [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13];

    public static FileUpload Upload(byte[] content, string name = "report.pdf") => new(name, new MemoryStream(content));

    public static FileIntake Intake(ICurrentUser user, TimeProvider clock, long maxBytes = 5 * 1024 * 1024) =>
        new(Options.Create(new FileUploadSettings { MaxFileSizeBytes = maxBytes }), user, clock);
}

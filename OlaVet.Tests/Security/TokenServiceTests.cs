using FluentAssertions;
using Microsoft.Extensions.Options;
using OlaVet.Application.Security;
using OlaVet.Infrastructure.Security;

namespace OlaVet.Tests.Security;

public class TokenServiceTests
{
    private readonly TokenService _service = new(Options.Create(new JwtSettings
    {
        SecretKey = "unit-test-signing-key-that-is-long-enough-1234567890",
        Issuer = "test",
        Audience = "test",
        AccessTokenExpiryMinutes = 15,
    }));

    [Fact]
    public void RefreshTokens_AreUnique_AndUrlSafe()
    {
        var tokens = Enumerable.Range(0, 1000).Select(_ => _service.GenerateRefreshToken()).ToList();

        tokens.Should().OnlyHaveUniqueItems();
        tokens.Should().AllSatisfy(t => t.Should().MatchRegex("^[A-Za-z0-9_-]{43}$")); // 32 bytes, base64url, no padding
    }

    [Fact]
    public void RefreshTokenHash_IsDeterministic_HexSha256_AndNotTheToken()
    {
        var token = _service.GenerateRefreshToken();

        var hash = _service.HashRefreshToken(token);

        hash.Should().MatchRegex("^[0-9a-f]{64}$");
        hash.Should().Be(_service.HashRefreshToken(token));
        hash.Should().NotBe(_service.HashRefreshToken(_service.GenerateRefreshToken()));
        hash.Should().NotContain(token);
    }

    [Fact]
    public void AccessToken_ExpiresAfterTheConfiguredMinutes()
    {
        var user = new OlaVet.Domain.Entities.ApplicationUser { UserId = 7, Email = "a@b.test", FirstName = "A", LastName = "B" };

        var token = _service.GenerateAccessToken(user, ["PetOwner"], ["pets.read"]);

        token.ExpiresAt.Should().BeCloseTo(DateTime.UtcNow.AddMinutes(15), TimeSpan.FromSeconds(5));
        token.Token.Split('.').Should().HaveCount(3, "a signed JWT has header, payload and signature");
    }
}

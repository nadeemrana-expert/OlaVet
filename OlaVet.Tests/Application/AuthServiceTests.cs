using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using OlaVet.Application.DTOs.Auth;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Implementations;
using OlaVet.Domain.Entities;
using OlaVet.Infrastructure.Data;
using OlaVet.Infrastructure.Repositories;
using OlaVet.Infrastructure.Security;

namespace OlaVet.Tests.Application;

/// <summary>AuthService against real repositories on EF Core's in-memory provider, with seeded roles.</summary>
public sealed class AuthServiceTests : IDisposable
{
    private const string Password = "Str0ng!Passw0rd";
    private readonly OlaVetDbContext _db;
    private readonly AuthService _auth;
    private readonly TokenService _tokens;

    public AuthServiceTests()
    {
        _db = new OlaVetDbContext(new DbContextOptionsBuilder<OlaVetDbContext>()
            .UseInMemoryDatabase($"auth-service-{Guid.NewGuid()}").Options);
        _db.Database.EnsureCreated(); // applies the HasData seed: roles and permissions

        var settings = Options.Create(new JwtSettings
        {
            SecretKey = "unit-test-signing-key-that-is-long-enough-1234567890",
            Issuer = "test",
            Audience = "test",
            RefreshTokenReuseGraceSeconds = 30,
        });
        _tokens = new TokenService(settings);
        _auth = new AuthService(new UserRepository(_db), new RoleRepository(_db), new UnitOfWork(_db), _tokens,
            new PasswordHasher(), settings, NullLogger<AuthService>.Instance);
    }

    public void Dispose() => _db.Dispose();

    [Fact]
    public async Task Register_CreatesUserAndPetOwnerProfileTogether()
    {
        var result = await _auth.RegisterAsync(NewRegistration("ann@example.test"));

        result.IsSuccess.Should().BeTrue();
        var user = await _db.Users.Include(u => u.PetOwner).SingleAsync();
        user.PetOwner.Should().NotBeNull();
        user.PetOwner!.Email.Should().Be("ann@example.test");
        result.Data!.Response.UserId.Should().Be(user.UserId, "the token is issued after the user has an id");
        result.Data.Response.PetOwnerId.Should().Be(user.PetOwnerId, "the app fills in the owner's own id from it");
    }

    [Fact]
    public async Task RefreshTokens_AreStoredOnlyAsHashes()
    {
        var session = (await _auth.RegisterAsync(NewRegistration("ann@example.test"))).Data!;

        var stored = await _db.RefreshTokens.SingleAsync();
        stored.TokenHash.Should().Be(_tokens.HashRefreshToken(session.RefreshToken));
        stored.TokenHash.Should().NotBe(session.RefreshToken);
    }

    [Fact]
    public async Task LoggingIn_KeepsOtherSessionsSignedIn()
    {
        var laptop = (await _auth.RegisterAsync(NewRegistration("ann@example.test"))).Data!;

        await _auth.LoginAsync(new LoginDto { Email = "ann@example.test", Password = Password });

        (await _auth.RefreshAsync(laptop.RefreshToken)).IsSuccess.Should().BeTrue();
    }

    [Fact]
    public async Task ConcurrentRefreshWithinTheGracePeriod_FailsWithoutRevokingTheWinner()
    {
        var original = (await _auth.RegisterAsync(NewRegistration("ann@example.test"))).Data!;
        var winner = (await _auth.RefreshAsync(original.RefreshToken)).Data!; // tab 1

        var loser = await _auth.RefreshAsync(original.RefreshToken);          // tab 2, a moment later

        loser.IsSuccess.Should().BeFalse();
        (await _auth.RefreshAsync(winner.RefreshToken)).IsSuccess.Should().BeTrue("a benign race must not log the user out");
    }

    [Fact]
    public async Task ReuseAfterTheGracePeriod_IsTreatedAsTheft()
    {
        var original = (await _auth.RegisterAsync(NewRegistration("ann@example.test"))).Data!;
        var current = (await _auth.RefreshAsync(original.RefreshToken)).Data!;
        var rotated = await _db.RefreshTokens.SingleAsync(t => t.TokenHash == _tokens.HashRefreshToken(original.RefreshToken));
        rotated.RevokedAt = DateTime.UtcNow.AddMinutes(-5); // pretend it was rotated long ago
        await _db.SaveChangesAsync();

        (await _auth.RefreshAsync(original.RefreshToken)).IsSuccess.Should().BeFalse();

        (await _auth.RefreshAsync(current.RefreshToken)).IsSuccess.Should().BeFalse("every session is revoked");
    }

    [Fact]
    public async Task ExpiredRefreshToken_IsRejected()
    {
        var session = (await _auth.RegisterAsync(NewRegistration("ann@example.test"))).Data!;
        var token = await _db.RefreshTokens.SingleAsync();
        token.ExpiresAt = DateTime.UtcNow.AddMinutes(-1);
        await _db.SaveChangesAsync();

        (await _auth.RefreshAsync(session.RefreshToken)).IsSuccess.Should().BeFalse();
    }

    [Fact]
    public async Task UnknownEmail_AndWrongPassword_GiveTheSameMessage()
    {
        await _auth.RegisterAsync(NewRegistration("ann@example.test"));

        var unknown = await _auth.LoginAsync(new LoginDto { Email = "nobody@example.test", Password = Password });
        var wrong = await _auth.LoginAsync(new LoginDto { Email = "ann@example.test", Password = "Wr0ng!Password" });

        unknown.Error.Should().Be(wrong.Error, "the response must not reveal whether the email exists");
    }

    [Fact]
    public async Task StaffAccount_IsLinkedToItsLab()
    {
        var lab = new Lab { LabName = "Central Lab", ContactNumber = "123" };
        _db.Labs.Add(lab);
        await _db.SaveChangesAsync();

        var result = await _auth.CreateStaffAccountAsync(new CreateStaffAccountDto
        {
            Email = "tech@example.test", Password = Password, FirstName = "Lab", LastName = "Tech",
            Role = RoleNames.LabTechnician, EntityId = lab.LabId,
        });

        result.IsSuccess.Should().BeTrue();
        (await _db.Users.SingleAsync(u => u.Email == "tech@example.test")).LabId.Should().Be(lab.LabId);
    }

    [Fact]
    public async Task AVetProfile_CanHaveOnlyOneAccount()
    {
        var vet = new Vet { VetName = "Dr. Who", ContactNumber = "123" };
        _db.Vets.Add(vet);
        await _db.SaveChangesAsync();
        CreateStaffAccountDto VetAccount(string email) => new()
        {
            Email = email, Password = Password, FirstName = "Doc", LastName = "Tor", Role = RoleNames.Vet, EntityId = vet.VetId,
        };

        (await _auth.CreateStaffAccountAsync(VetAccount("vet1@example.test"))).IsSuccess.Should().BeTrue();
        (await _auth.CreateStaffAccountAsync(VetAccount("vet2@example.test"))).IsSuccess.Should().BeFalse();
    }

    private static RegisterDto NewRegistration(string email) => new()
    {
        Email = email,
        Password = Password,
        ConfirmPassword = Password,
        FirstName = "Ann",
        LastName = "Owner",
        GdprConsent = true,
    };
}

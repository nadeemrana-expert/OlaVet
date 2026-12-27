// =============================================
// File: OlaVet.Infrastructure/Security/TokenService.cs
// Access-token (JWT) and refresh-token generation
// =============================================

using System.Buffers.Text;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Entities;

namespace OlaVet.Infrastructure.Security;

/// <summary>
/// Issues HMAC-SHA256 JWTs with <see cref="JsonWebTokenHandler"/> (the handler JwtBearer itself validates with;
/// <c>JwtSecurityTokenHandler</c> is the legacy one) and opaque refresh tokens.
/// <para>
/// Claims use the standard short JWT names ("sub", "role", "email"). On the way in, JwtBearer maps "sub" to
/// <see cref="ClaimTypes.NameIdentifier"/> and "role" to <see cref="ClaimTypes.Role"/>, which is what
/// <c>User.IsInRole</c> and the API's claim helpers read.
/// </para>
/// </summary>
public sealed class TokenService(IOptions<JwtSettings> options) : ITokenService
{
    public const string PermissionClaim = "permission";
    public const string PetOwnerIdClaim = "petOwnerId";
    public const string VetIdClaim = "vetId";
    public const string LabIdClaim = "labId";
    public const string StoreIdClaim = "storeId";

    private static readonly JsonWebTokenHandler Handler = new();
    private readonly JwtSettings _settings = options.Value;

    public AccessToken GenerateAccessToken(ApplicationUser user, IEnumerable<string> roles, IEnumerable<string> permissions)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.UserId.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email),
            new(JwtRegisteredClaimNames.GivenName, user.FirstName),
            new(JwtRegisteredClaimNames.FamilyName, user.LastName),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
        };
        claims.AddRange(roles.Select(role => new Claim("role", role)));
        claims.AddRange(permissions.Select(permission => new Claim(PermissionClaim, permission)));

        // Profile ids let endpoints check ownership ("is this my pet?") without a database lookup.
        AddIfSet(claims, PetOwnerIdClaim, user.PetOwnerId);
        AddIfSet(claims, VetIdClaim, user.VetId);
        AddIfSet(claims, LabIdClaim, user.LabId);
        AddIfSet(claims, StoreIdClaim, user.StoreId);

        var now = DateTime.UtcNow;
        var expiresAt = now.AddMinutes(_settings.AccessTokenExpiryMinutes);
        var token = Handler.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = _settings.Issuer,
            Audience = _settings.Audience,
            Subject = new ClaimsIdentity(claims),
            IssuedAt = now,
            NotBefore = now,
            Expires = expiresAt,
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_settings.SecretKey)), SecurityAlgorithms.HmacSha256),
        });

        return new AccessToken(token, expiresAt);
    }

    /// <summary>256 bits from the OS cryptographic RNG: unguessable, so a fast hash is enough to store it.</summary>
    public string GenerateRefreshToken() => Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));

    /// <summary>
    /// SHA-256, not BCrypt: BCrypt's slowness protects low-entropy passwords from guessing, but a 256-bit random
    /// token can't be guessed, and refresh lookups need to be fast and deterministic (an indexed equality match).
    /// </summary>
    public string HashRefreshToken(string refreshToken) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(refreshToken)));

    private static void AddIfSet(List<Claim> claims, string type, int? value)
    {
        if (value.HasValue)
        {
            claims.Add(new Claim(type, value.Value.ToString(), ClaimValueTypes.Integer32));
        }
    }
}

// =============================================
// File: OlaVet.Application/Services/Implementations/AuthService.cs
// Registration, login, refresh-token rotation, logout and account management.
// =============================================

using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.DTOs.Auth;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Interfaces;

namespace OlaVet.Application.Services.Implementations;

/// <summary>
/// Session model:
/// <list type="bullet">
///   <item>Access token: short-lived JWT, kept in memory by the client.</item>
///   <item>
///     Refresh token: random, stored hashed, sent in an HttpOnly cookie, single-use. Every refresh rotates it.
///     Presenting a rotated token again means it was copied, so every session of that user is revoked
///     (reuse detection), unless it happens within a few seconds, which is two tabs racing, not theft.
///   </item>
/// </list>
/// </summary>
public class AuthService(
    IUserRepository userRepository,
    IRoleRepository roleRepository,
    IUnitOfWork unitOfWork,
    ITokenService tokenService,
    IPasswordHasher passwordHasher,
    IOptions<JwtSettings> jwtOptions,
    ILogger<AuthService> logger) : IAuthService
{
    private const int MaxFailedLogins = 5;
    private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);
    private const string InvalidCredentials = "Invalid email or password";

    // A real BCrypt hash of a random value, computed once. Verifying against it when the email is unknown makes
    // "no such user" take as long as "wrong password", so response times don't reveal which emails exist.
    private static string? s_dummyPasswordHash;

    private readonly JwtSettings _jwt = jwtOptions.Value;

    // ------------------------------------------------------------------ register / login

    public async Task<Result<AuthSession>> RegisterAsync(RegisterDto dto, string? ipAddress = null)
    {
        if (await userRepository.EmailExistsAsync(dto.Email))
        {
            logger.LogInformation("Registration attempt with an existing email: {Email}", MaskEmail(dto.Email));
            return Result<AuthSession>.Failure("An account with this email already exists");
        }

        // Self-registration always creates a pet owner. Staff roles (Vet, LabTechnician, StoreManager) can read
        // other people's data, so only an admin can create them (CreateStaffAccountAsync).
        var role = await roleRepository.GetByNameAsync(RoleNames.PetOwner)
                   ?? throw new InvalidOperationException("The PetOwner role is missing; run the database migrations.");

        var user = new ApplicationUser
        {
            Email = dto.Email.Trim(),
            PasswordHash = passwordHasher.HashPassword(dto.Password),
            FirstName = dto.FirstName.Trim(),
            LastName = dto.LastName.Trim(),
            PhoneNumber = dto.PhoneNumber,
            GdprConsentGiven = dto.GdprConsent,
            GdprConsentDate = dto.GdprConsent ? DateTime.UtcNow : null,
            LastLoginDate = DateTime.UtcNow,
            // The profile is part of the same object graph, so user, role and profile are saved by one
            // SaveChanges, which is one transaction: never a user without a profile.
            PetOwner = new PetOwner
            {
                OwnerName = $"{dto.FirstName} {dto.LastName}".Trim(),
                Email = dto.Email.Trim(),
                ContactNumber = dto.PhoneNumber ?? string.Empty,
            },
        };
        user.UserRoles.Add(new UserRole { Role = role });

        await userRepository.AddAsync(user);
        await unitOfWork.SaveChangesAsync();

        // Issued only after saving: the token's claims need the database-generated UserId and PetOwnerId.
        var session = IssueSession(user, ipAddress);
        await unitOfWork.SaveChangesAsync();

        logger.LogInformation("User {UserId} registered as {Role}", user.UserId, RoleNames.PetOwner);
        return Result<AuthSession>.Success(session);
    }

    public async Task<Result<AuthSession>> LoginAsync(LoginDto dto, string? ipAddress = null)
    {
        var user = await userRepository.GetByEmailAsync(dto.Email);
        if (user is null)
        {
            passwordHasher.VerifyPassword(dto.Password, DummyPasswordHash()); // equalize timing; result ignored
            logger.LogInformation("Login attempt for an unknown email: {Email}", MaskEmail(dto.Email));
            return Result<AuthSession>.Failure(InvalidCredentials);
        }

        if (user.IsLockedOut && user.LockoutEnd > DateTime.UtcNow)
        {
            logger.LogWarning("Login attempt for locked account {UserId}", user.UserId);
            return Result<AuthSession>.Failure("Account is temporarily locked after too many failed attempts. Try again later.");
        }

        if (!passwordHasher.VerifyPassword(dto.Password, user.PasswordHash))
        {
            RegisterFailedLogin(user);
            await unitOfWork.SaveChangesAsync();
            return Result<AuthSession>.Failure(InvalidCredentials);
        }

        user.FailedLoginAttempts = 0;
        user.IsLockedOut = false;
        user.LockoutEnd = null;
        user.LastLoginDate = DateTime.UtcNow;
        PruneOldRefreshTokens(user);

        // Other sessions (another browser, the phone) stay signed in: one login doesn't log out the others.
        var session = IssueSession(user, ipAddress);
        await unitOfWork.SaveChangesAsync();

        logger.LogInformation("User {UserId} logged in", user.UserId);
        return Result<AuthSession>.Success(session);
    }

    // ------------------------------------------------------------------ refresh / logout

    public async Task<Result<AuthSession>> RefreshAsync(string refreshToken, string? ipAddress = null)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return Result<AuthSession>.Failure("No active session");
        }

        var hash = tokenService.HashRefreshToken(refreshToken);
        var user = await userRepository.GetByRefreshTokenHashAsync(hash);
        var token = user?.RefreshTokens.FirstOrDefault(t => t.TokenHash == hash);
        if (user is null || token is null)
        {
            return Result<AuthSession>.Failure("No active session");
        }

        if (token.IsRevoked)
        {
            var sinceRevoked = DateTime.UtcNow - token.RevokedAt!.Value;
            if (token.ReplacedByTokenHash is not null && sinceRevoked < TimeSpan.FromSeconds(_jwt.RefreshTokenReuseGraceSeconds))
            {
                // Two requests (e.g. two tabs) used the same token at nearly the same time. The other one already
                // got the new token; this one simply fails.
                return Result<AuthSession>.Failure("Session was just refreshed");
            }

            // A rotated or logged-out token came back: someone has a copy. End every session of this user.
            logger.LogWarning("Refresh token reuse detected for user {UserId}; revoking all sessions", user.UserId);
            RevokeAll(user, ipAddress, "Reuse of a revoked refresh token");
            await unitOfWork.SaveChangesAsync();
            return Result<AuthSession>.Failure("Session revoked. Please sign in again.");
        }

        if (token.IsExpired)
        {
            return Result<AuthSession>.Failure("Session expired. Please sign in again.");
        }

        var session = IssueSession(user, ipAddress);
        token.RevokedAt = DateTime.UtcNow;
        token.RevokedByIp = ipAddress;
        token.RevokeReason = "Rotated";
        token.ReplacedByTokenHash = tokenService.HashRefreshToken(session.RefreshToken);
        await unitOfWork.SaveChangesAsync();

        return Result<AuthSession>.Success(session);
    }

    public async Task RevokeAsync(string? refreshToken, string? ipAddress = null)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return;
        }

        var hash = tokenService.HashRefreshToken(refreshToken);
        var user = await userRepository.GetByRefreshTokenHashAsync(hash);
        var token = user?.RefreshTokens.FirstOrDefault(t => t.TokenHash == hash);
        if (user is null || token is null || !token.IsActive)
        {
            return; // already signed out: logout is idempotent
        }

        token.RevokedAt = DateTime.UtcNow;
        token.RevokedByIp = ipAddress;
        token.RevokeReason = "Logout";
        await unitOfWork.SaveChangesAsync();
        logger.LogInformation("User {UserId} logged out", user.UserId);
    }

    // ------------------------------------------------------------------ account

    public async Task<Result<bool>> ChangePasswordAsync(int userId, ChangePasswordDto dto)
    {
        // Loads the refresh tokens too: changing the password must sign out every other session.
        var user = await userRepository.GetByIdWithRefreshTokensAsync(userId);
        if (user is null)
        {
            return Result<bool>.Failure("User not found");
        }

        if (!passwordHasher.VerifyPassword(dto.CurrentPassword, user.PasswordHash))
        {
            return Result<bool>.Failure("Current password is incorrect");
        }

        user.PasswordHash = passwordHasher.HashPassword(dto.NewPassword);
        RevokeAll(user, ipAddress: null, "Password changed");
        await unitOfWork.SaveChangesAsync();

        logger.LogInformation("Password changed for user {UserId}; all sessions revoked", userId);
        return Result<bool>.Success(true);
    }

    public async Task<Result<AuthResponseDto>> GetCurrentUserAsync(int userId)
    {
        var user = await userRepository.GetByIdWithRolesAsync(userId);
        return user is null
            ? Result<AuthResponseDto>.Failure("User not found")
            : Result<AuthResponseDto>.Success(ToResponse(user, accessToken: null));
    }

    public async Task<Result<AuthResponseDto>> CreateStaffAccountAsync(CreateStaffAccountDto dto)
    {
        var entityId = dto.EntityId!.Value; // guaranteed by CreateStaffAccountDtoValidator

        var user = new ApplicationUser
        {
            Email = dto.Email.Trim(),
            PasswordHash = passwordHasher.HashPassword(dto.Password),
            FirstName = dto.FirstName.Trim(),
            LastName = dto.LastName.Trim(),
            PhoneNumber = dto.PhoneNumber,
            EmailConfirmed = true, // created by an admin
        };

        switch (dto.Role)
        {
            case RoleNames.Vet:
                if (await unitOfWork.Vets.GetByIdAsync(entityId) is null)
                    return Result<AuthResponseDto>.Failure($"Vet with ID {entityId} not found.");
                if (await userRepository.IsVetLinkedAsync(entityId))
                    return Result<AuthResponseDto>.Failure($"Vet {entityId} already has an account.");
                user.VetId = entityId;
                break;

            case RoleNames.LabTechnician:
                if (await unitOfWork.Labs.GetByIdAsync(entityId) is null)
                    return Result<AuthResponseDto>.Failure($"Lab with ID {entityId} not found.");
                user.LabId = entityId;
                break;

            case RoleNames.StoreManager:
                if (await unitOfWork.Stores.GetByIdAsync(entityId) is null)
                    return Result<AuthResponseDto>.Failure($"Store with ID {entityId} not found.");
                user.StoreId = entityId;
                break;

            default:
                return Result<AuthResponseDto>.Failure("Role must be Vet, LabTechnician or StoreManager.");
        }

        if (await userRepository.EmailExistsAsync(dto.Email))
        {
            return Result<AuthResponseDto>.Failure("An account with this email already exists.");
        }

        var role = await roleRepository.GetByNameAsync(dto.Role)
                   ?? throw new InvalidOperationException($"The {dto.Role} role is missing; run the database migrations.");
        user.UserRoles.Add(new UserRole { Role = role });

        await userRepository.AddAsync(user);
        await unitOfWork.SaveChangesAsync();

        logger.LogInformation("Staff account {UserId} created as {Role} for entity {EntityId}", user.UserId, dto.Role, entityId);
        return Result<AuthResponseDto>.Success(ToResponse(user, accessToken: null));
    }

    // ------------------------------------------------------------------ helpers

    /// <summary>Creates an access token and a new refresh token, and attaches the token's hash to the user.</summary>
    private AuthSession IssueSession(ApplicationUser user, string? ipAddress)
    {
        var (roles, permissions) = RolesAndPermissions(user);
        var accessToken = tokenService.GenerateAccessToken(user, roles, permissions);
        var refreshToken = tokenService.GenerateRefreshToken();
        var refreshExpiresAt = DateTime.UtcNow.AddDays(_jwt.RefreshTokenExpiryDays);

        user.RefreshTokens.Add(new RefreshToken
        {
            TokenHash = tokenService.HashRefreshToken(refreshToken),
            ExpiresAt = refreshExpiresAt,
            CreatedByIp = ipAddress,
        });

        return new AuthSession(ToResponse(user, accessToken), refreshToken, refreshExpiresAt);
    }

    private static AuthResponseDto ToResponse(ApplicationUser user, AccessToken? accessToken)
    {
        var (roles, permissions) = RolesAndPermissions(user);
        return new AuthResponseDto
        {
            UserId = user.UserId,
            Email = user.Email,
            FirstName = user.FirstName,
            LastName = user.LastName,
            AccessToken = accessToken?.Token ?? string.Empty,
            AccessTokenExpiry = accessToken?.ExpiresAt ?? default,
            Roles = roles,
            Permissions = permissions,
            PetOwnerId = user.PetOwnerId,
            VetId = user.VetId,
            LabId = user.LabId,
            StoreId = user.StoreId,
        };
    }

    private static (List<string> Roles, List<string> Permissions) RolesAndPermissions(ApplicationUser user) => (
        user.UserRoles.Select(ur => ur.Role.Name).ToList(),
        user.UserRoles.SelectMany(ur => ur.Role.RolePermissions).Select(rp => rp.Permission.Name).Distinct().ToList());

    private void RegisterFailedLogin(ApplicationUser user)
    {
        // An expired lockout starts a fresh count.
        if (user.IsLockedOut && user.LockoutEnd <= DateTime.UtcNow)
        {
            user.IsLockedOut = false;
            user.LockoutEnd = null;
            user.FailedLoginAttempts = 0;
        }

        user.FailedLoginAttempts++;
        if (user.FailedLoginAttempts >= MaxFailedLogins)
        {
            user.IsLockedOut = true;
            user.LockoutEnd = DateTime.UtcNow.Add(LockoutDuration);
            logger.LogWarning("Account {UserId} locked for {Minutes} minutes after {Attempts} failed logins",
                user.UserId, LockoutDuration.TotalMinutes, user.FailedLoginAttempts);
        }
    }

    private static void RevokeAll(ApplicationUser user, string? ipAddress, string reason)
    {
        foreach (var token in user.RefreshTokens.Where(t => t.IsActive))
        {
            token.RevokedAt = DateTime.UtcNow;
            token.RevokedByIp = ipAddress;
            token.RevokeReason = reason;
        }
    }

    /// <summary>Deletes tokens that can no longer be used and are past any audit interest, keeping the table small.</summary>
    private void PruneOldRefreshTokens(ApplicationUser user)
    {
        var cutoff = DateTime.UtcNow.AddDays(-_jwt.RefreshTokenExpiryDays);
        foreach (var stale in user.RefreshTokens.Where(t => !t.IsActive && t.CreatedAt < cutoff).ToList())
        {
            user.RefreshTokens.Remove(stale);
        }
    }

    private string DummyPasswordHash() =>
        s_dummyPasswordHash ??= passwordHasher.HashPassword(Guid.NewGuid().ToString());

    private static string MaskEmail(string email)
    {
        var at = email.IndexOf('@');
        return at <= 1 ? "***" : $"{email[0]}***{email[at..]}";
    }
}

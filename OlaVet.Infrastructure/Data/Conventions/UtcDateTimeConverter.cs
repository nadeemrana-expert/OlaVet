using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace OlaVet.Infrastructure.Data.Conventions;

/// <summary>
/// Ensures every <see cref="DateTime"/> written to PostgreSQL is UTC.
/// <para>
/// Npgsql maps <see cref="DateTime"/> to <c>timestamp with time zone</c>, which only accepts
/// <see cref="DateTimeKind.Utc"/> values and throws for anything else. Values arriving from JSON without
/// an offset have <see cref="DateTimeKind.Unspecified"/>; the API treats those as UTC. Values read back are
/// marked as UTC, so they serialize with a trailing "Z" and clients can convert to local time.
/// </para>
/// </summary>
public sealed class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
    v => v.Kind == DateTimeKind.Utc ? v
       : v.Kind == DateTimeKind.Local ? v.ToUniversalTime()
       : DateTime.SpecifyKind(v, DateTimeKind.Utc),
    v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

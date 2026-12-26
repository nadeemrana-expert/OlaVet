# OlaVet

[![CI](https://github.com/nadeemrana-expert/OlaVet/actions/workflows/ci.yml/badge.svg)](https://github.com/nadeemrana-expert/OlaVet/actions/workflows/ci.yml)

OlaVet is a pet-healthcare platform. Pet owners manage their pets and medical records,
book clinic or video appointments with vets, book lab tests, order medicine from stores,
pay providers, and leave reviews.

It is a learning project that aims to follow standard practice end to end: a layered
architecture, tests, CI, configuration kept out of source control, and cloud deployment.

The original requirements and ERDs are in [docs/design](docs/design/README.md).

## Tech stack

| Layer | Technology |
|---|---|
| API | ASP.NET Core (.NET 10), EF Core, JWT auth with refresh tokens, FluentValidation, AutoMapper, Swagger |
| Frontend | Angular 21 (standalone components), Chart.js, Vitest |
| Database | SQL Server today. Planned move to PostgreSQL ([Neon](https://neon.tech)) |
| CI | GitHub Actions |
| Hosting (planned) | Frontend on [Vercel](https://vercel.com), API as a Docker container on [Render](https://render.com) |

## Repository layout

```
OlaVet.Domain/          Entities and repository interfaces. No dependencies.
OlaVet.Application/     Use-case services, DTOs, validators, mappings. Depends on Domain.
OlaVet.Infrastructure/  EF Core DbContext, migrations, repositories, security implementations.
OlaVet.API/             ASP.NET Core host: controllers, middleware, DI composition root.
OlaVet.Tests/           xUnit tests.
OlaVet.DataSeeder/      Console app that generates bulk fake data (Bogus + Dapper).
Database/               Hand-written SQL scripts (schema, seed data, indexes).
olavet-frontend/        Angular single-page app.
docs/design/            Original requirements, ER sketches and diagrams.
```

Dependencies point inward: `API → Application/Infrastructure → Domain`. The Domain project
references nothing.

Build settings shared by every project live in [Directory.Build.props](Directory.Build.props).
Every NuGet version is declared once in [Directory.Packages.props](Directory.Packages.props)
(Central Package Management).

## Prerequisites

- [.NET SDK 10](https://dotnet.microsoft.com/download). [global.json](global.json) pins
  the SDK band.
- [Node.js 22](https://nodejs.org) and npm.
- SQL Server (Developer or Express edition), reachable as `localhost` with Windows
  authentication.

## Running locally

### 1. Database

The EF Core migration is currently out of date: it is missing the security tables. Build
the database from the SQL scripts instead. Run them in order against SQL Server:

```
Database/01_CreateDatabase.sql
Database/02_SeedLookupData.sql
Database/03_CreateSecurityTables.sql
Database/04_SeedSecurityData.sql
Database/05_PerformanceIndexes.sql
Database/06_SeedUserAccounts.sql
```

The seeded login accounts are listed in `06_SeedUserAccounts.sql`.

> Phase 2 of the roadmap replaces this step with `dotnet ef database update` against
> PostgreSQL.

### 2. API secrets

Secrets are never stored in `appsettings.json`. For local development they live in
.NET user-secrets, which are stored in your user profile, outside the repository.
Set the JWT signing key once:

```bash
# Any random string of at least 32 characters. This one is generated with Python:
dotnet user-secrets set "JwtSettings:SecretKey" "$(python -c 'import secrets; print(secrets.token_urlsafe(48))')" --project OlaVet.API
```

If the key is missing, the API refuses to start and prints this command.

The local connection string is in `OlaVet.API/appsettings.Development.json`. It uses Windows
authentication and contains no password. To point at a different server, override it
without editing the file:

```bash
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "<connection string>" --project OlaVet.API
```

### 3. Run the API

```bash
dotnet run --project OlaVet.API --launch-profile http
```

The API listens on http://localhost:5027. Swagger UI is at http://localhost:5027/swagger
(Development only).

### 4. Run the frontend

```bash
cd olavet-frontend
npm ci
npm start
```

Open http://localhost:4200. The dev build calls the API at `http://localhost:5027/api`.

## Tests

```bash
dotnet test OlaVet.slnx                      # backend
cd olavet-frontend && npm test -- --watch=false   # frontend
```

## Configuration

ASP.NET Core reads configuration in layers, and each layer overrides the one before it:

1. `appsettings.json`
2. `appsettings.{Environment}.json`
3. user-secrets (Development only)
4. environment variables

In production every secret comes from environment variables. A double underscore stands
for a section separator:

| Setting | Environment variable |
|---|---|
| Database connection | `ConnectionStrings__DefaultConnection` |
| JWT signing key (32 characters or more) | `JwtSettings__SecretKey` |
| Allowed CORS origins | `CorsSettings__AllowedOrigins__0`, `__1`, … |

## Continuous integration

[.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push and pull request to
`main`:

- **Backend:** a locked-mode restore, a Release build, and tests. Test results and coverage
  are uploaded as an artifact.
- **Frontend:** `npm ci`, the unit tests, and a production build.

NuGet lock files (`packages.lock.json`) are committed. After adding or upgrading a package,
run `dotnet restore` and commit the updated lock files. Otherwise CI fails.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 1 | Repository hygiene: `.gitignore`, secrets out of config, shared build props, central package management, CI, docs | in progress |
| 2 | Data model reconciled with the design docs; PostgreSQL; a single EF Core migration and code-based seeding; SQL scripts retired | planned |
| 3 | Backend: thin controllers over services, DTOs only, validation, ProblemDetails errors, health checks, auth and security fixes, package updates | planned |
| 4 | Missing features: appointment and order status flows, reviews, wallet payments, medical records, vet availability, lab test results | planned |
| 5 | Frontend: environment config, Vercel setup, auth refresh fixes, typed forms, signals, ESLint and Prettier, tests | planned |
| 6 | Integration tests, Docker image, deployment to Vercel, Render and Neon, continuous deployment | planned |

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
| Database | PostgreSQL ([Neon](https://neon.tech)), EF Core migrations, snake_case naming |
| CI | GitHub Actions |
| Hosting (planned) | Frontend on [Vercel](https://vercel.com), API as a Docker container on [Render](https://render.com) |

## Repository layout

```
OlaVet.Domain/          Entities and repository interfaces. No dependencies.
OlaVet.Application/     Use-case services, DTOs, validators, mappings. Depends on Domain.
OlaVet.Infrastructure/  EF Core DbContext, migrations, repositories, security implementations.
OlaVet.API/             ASP.NET Core host: controllers, middleware, DI composition root.
OlaVet.Tests/           xUnit tests.
OlaVet.DataSeeder/      Console tool: creates the first admin and optional demo data.
olavet-frontend/        Angular single-page app.
docs/data-model.md      Schema overview and data-model decisions.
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
- A PostgreSQL database. A free [Neon](https://neon.tech) project works well; a local
  PostgreSQL 16+ install does too.

## Running locally

All secrets go in .NET **user-secrets**, which live in your user profile outside the
repository. `appsettings.json` never contains secrets. The commands below run from the repo root.

### 1. Tools and secrets

```bash
dotnet tool restore   # installs the pinned dotnet-ef version from dotnet-tools.json

# Database. Npgsql uses Key=Value connection strings, not postgresql:// URLs.
# With Neon, use the *direct* host (no "-pooler" in the name) for development and migrations.
dotnet user-secrets set "ConnectionStrings:DefaultConnection" \
  "Host=<host>;Database=<db>;Username=<user>;Password=<password>;SSL Mode=Require" --project OlaVet.API

# JWT signing key: any random string of 32+ characters
dotnet user-secrets set "JwtSettings:SecretKey" "$(python -c 'import secrets; print(secrets.token_urlsafe(48))')" --project OlaVet.API
```

If either value is missing, the API refuses to start and says which one.

### 2. Database

```bash
# Create or upgrade the schema, including roles, permissions and medicine types
dotnet ef database update --project OlaVet.Infrastructure --startup-project OlaVet.API
```

Then create the first admin account and, optionally, demo data. The seeder reads the same
user-secrets as the API:

```bash
dotnet user-secrets set "Seed:AdminEmail" "admin@example.com" --project OlaVet.API
dotnet user-secrets set "Seed:AdminPassword" "<12+ characters>" --project OlaVet.API
dotnet user-secrets set "Seed:DemoUserPassword" "<password for all demo accounts>" --project OlaVet.API

dotnet run --project OlaVet.DataSeeder -- all     # or: admin | demo
```

Demo accounts are `owner1@demo.olavet.local` … `owner40@`, `vet1@` … `vet12@`, `lab1@` … `lab4@`
and `store1@` … `store4@`. All of them use `Seed:DemoUserPassword`. Both seeders are safe to
re-run, because they skip work that has already been done.

See [docs/data-model.md](docs/data-model.md) for the schema and the reasoning behind it.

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
| Seeder: admin account | `Seed__AdminEmail`, `Seed__AdminPassword` |
| Seeder: demo account password | `Seed__DemoUserPassword` |
| Allowed CORS origins | `CorsSettings__AllowedOrigins__0`, `__1`, … |

## Continuous integration

[.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push and pull request to
`main`:

- **Backend:** a locked-mode restore, a Release build, a check that the EF Core model has no
  changes missing a migration, and tests. Test results and coverage are uploaded as an artifact.
- **Frontend:** `npm ci`, the unit tests, and a production build.

NuGet lock files (`packages.lock.json`) are committed. After adding or upgrading a package,
run `dotnet restore` and commit the updated lock files. Otherwise CI fails.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 1 | Repository hygiene: `.gitignore`, secrets out of config, shared build props, central package management, CI, docs | done |
| 2 | Data model reconciled with the design docs; PostgreSQL; a single EF Core migration and code-based seeding; SQL scripts retired | in progress |
| 3 | Backend: thin controllers over services, DTOs only, validation, ProblemDetails errors, health checks, auth and security fixes, package updates | planned |
| 4 | Missing features: appointment and order status flows, reviews, wallet payments, medical records, vet availability, lab test results | planned |
| 5 | Frontend: environment config, Vercel setup, auth refresh fixes, typed forms, signals, ESLint and Prettier, tests | planned |
| 6 | Integration tests, Docker image, deployment to Vercel, Render and Neon, continuous deployment | planned |

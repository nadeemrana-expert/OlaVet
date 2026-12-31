# OlaVet

[![CI](https://github.com/nadeemrana-expert/OlaVet/actions/workflows/ci.yml/badge.svg)](https://github.com/nadeemrana-expert/OlaVet/actions/workflows/ci.yml)
[![Deploy](https://github.com/nadeemrana-expert/OlaVet/actions/workflows/deploy.yml/badge.svg)](https://github.com/nadeemrana-expert/OlaVet/actions/workflows/deploy.yml)

**Live:** https://olavet.vercel.app (the API sleeps when idle, so the first request can take a minute).

OlaVet is a pet-healthcare platform. Pet owners manage their pets and medical records,
book clinic or video appointments with vets, book lab tests, order medicine from stores,
pay providers, and leave reviews.

It is a learning project that aims to follow standard practice end to end: a layered
architecture, tests, CI, configuration kept out of source control, and cloud deployment.

| A pet owner's home | A pharmacy's home |
|---|---|
| ![The next visit, the pets, the medicine ordered and the wallet](docs/images/owner-home.png) | ![Open orders grouped by what to do next, and what runs low](docs/images/pharmacy-home.png) |

The original requirements and ERDs are in [docs/design](docs/design/README.md).

## Tech stack

| Layer | Technology |
|---|---|
| API | ASP.NET Core (.NET 10), EF Core, JWT auth with refresh tokens, FluentValidation, RFC 9457 problem details, built-in OpenAPI with Scalar |
| Frontend | Angular 21 (standalone components, signals, no zone.js), Vitest; its own design, see [docs/ui.md](docs/ui.md) |
| Database | PostgreSQL ([Neon](https://neon.tech)), EF Core migrations, snake_case naming |
| CI | GitHub Actions |
| Hosting | Frontend on [Vercel](https://vercel.com), API as a Docker container on [Render](https://render.com), database on [Neon](https://neon.tech); see [docs/deployment.md](docs/deployment.md) |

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
docs/auth.md            How sign-in, tokens and sessions work, and why.
docs/ui.md              How the interface is put together: colour, type, words, the shared pieces.
docs/testing.md         What the tests cover, and how to run them.
docs/deployment.md      Where it runs, and how a merge gets there.
docs/design/            Original requirements, ER sketches and diagrams.
```

Dependencies point inward: `API → Application/Infrastructure → Domain`. The Domain project
references nothing.

A request flows like this:

1. **The controller** handles HTTP only. It declares the permission an endpoint needs
   (`[HasPermission]`), passes DTOs to a service, and turns the returned `Result` into a response
   (`this.ToActionResult(...)`: success, 404, 403, 409 and so on, as problem details).
2. **The service** (`OlaVet.Application/Services`) holds the business rules and the per-record access
   checks through `ICurrentUser`. For example, a pet owner only ever sees their own pets. It maps
   entities to DTOs with explicit `ToDto()` methods (`OlaVet.Application/Mappings`).
3. **Repositories and the unit of work** (`OlaVet.Infrastructure`) query and save with EF Core.
   Work that spans several saves goes through `IUnitOfWork.ExecuteInTransactionAsync`, which runs it
   inside EF Core's retrying execution strategy. Read-only aggregates, such as the dashboard counts,
   live in query classes (`OlaVet.Application/Queries` declares them, `OlaVet.Infrastructure/Queries`
   implements them as SQL `COUNT`/`SUM`).

Every controller follows this pattern: none touches the `DbContext` or returns an entity.

**Time.** Instants are stored and sent in UTC (`...Z`). Vet hours and "today" are wall-clock times in
the clinic's time zone (`Clinic:TimeZone`, default `Asia/Karachi`). `ClinicTime` converts between the
two, so a `?date=2026-01-05` query means the clinic's 5 January. A vet appointment must start one of the
vet's slots (`GET /api/appointments/vet/available-slots`), and the database refuses to double-book one.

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

The demo data is a small clinic network written by hand (`OlaVet.DataSeeder/DemoPeople.cs` and
`DemoCare.cs`): people and their pets, what was wrong with them and what was done about it, with
visits up to a month ahead and ten months back, counted from the day you run it.

Demo accounts are `owner1@demo.olavet.local` … `owner40@`, `vet1@` … `vet12@`, `lab1@` … `lab4@`
and `store1@` … `store4@`. All of them use `Seed:DemoUserPassword`. Both seeders are safe to
re-run, because they skip work that has already been done.

See [docs/data-model.md](docs/data-model.md) for the schema and the reasoning behind it.

### 3. Run the API

```bash
dotnet run --project OlaVet.API --launch-profile http
```

The API listens on http://localhost:5027. In Development:

| URL | What |
|---|---|
| http://localhost:5027/scalar | Interactive API reference. Log in with `POST /api/auth/login`, then paste the access token. |
| http://localhost:5027/openapi/v1.json | The OpenAPI document, generated by ASP.NET Core |
| http://localhost:5027/health/live | Liveness: the process is running |
| http://localhost:5027/health/ready | Readiness: the API can reach the database |

### 4. Run the frontend

```bash
cd olavet-frontend
npm ci
npm start
```

Open http://localhost:4200. The app calls `/api/...` on its own origin, and the dev server proxies those
calls to the API on `http://localhost:5027` ([proxy.conf.json](olavet-frontend/proxy.conf.json)), so
start the API first. Same-origin calls are what let the refresh-token cookie be first-party; see
[docs/auth.md](docs/auth.md).

## API conventions

- **Authentication:** a 15-minute bearer access token, plus a rotating refresh token in an
  HttpOnly cookie. See [docs/auth.md](docs/auth.md).
- **Errors** use [RFC 9457 problem details](https://www.rfc-editor.org/rfc/rfc9457)
  (`application/problem+json`): `status`, `title`, `detail` and a `traceId` that matches the
  server logs. Validation failures add `errors`, keyed by field name. Unexpected errors return a
  generic 500 and never include exception details.
- **Validation:** every request body that has a FluentValidation validator in
  `OlaVet.Application/Validators` is validated before the controller runs.
- **Lists** take `page` and `pageSize` (1 to 100) and answer with `items` and `totalCount`. A filter narrows
  what the caller may see and never widens it. Every appointment is either `when=upcoming` or
  `when=history`; `when=fromToday` is an agenda, which also keeps what is already done today.
- **Rate limits:** 300 requests a minute per client. Login and registration are limited to 10
  every 5 minutes per IP address. When you exceed a limit you get a `429` with a `Retry-After` header.
- **Enums** are sent and accepted as names, for example `"Pending"`. **Timestamps** are UTC
  ISO-8601 values ending in `Z`.

## Tests

```bash
dotnet test OlaVet.slnx                      # backend
cd olavet-frontend && npm test -- --watch=false   # frontend
```

The backend's PostgreSQL integration tests run when Docker is available, or when `OLAVET_TEST_POSTGRES`
points at a throwaway server; otherwise they are skipped and say why. See [docs/testing.md](docs/testing.md).

The API also builds as a container image: `docker build -t olavet-api .` (see the [Dockerfile](Dockerfile)).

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
| Access token lifetime, minutes (default 15) | `JwtSettings__AccessTokenExpiryMinutes` |
| Refresh token lifetime, days (default 7) | `JwtSettings__RefreshTokenExpiryDays` |
| Rate limits (defaults 300 a minute globally, 10 per 5 minutes for login and registration) | `RateLimiting__GlobalPermitLimit`, `RateLimiting__AuthPermitLimit` |
| Clinic time zone: an IANA id, used for opening hours and vet availability (default `Asia/Karachi`) | `Clinic__TimeZone` |
| Seeder: admin account | `Seed__AdminEmail`, `Seed__AdminPassword` |
| Seeder: demo account password | `Seed__DemoUserPassword` |
| Allowed CORS origins (the frontend URL; Development already allows `http://localhost:4200`) | `CorsSettings__AllowedOrigins__0`, `__1`, … |

## Continuous integration

[.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push and pull request to
`main`:

- **Backend:** a locked-mode restore, a Release build, a check that the EF Core model has no
  changes missing a migration, and tests, including the PostgreSQL integration tests (Testcontainers).
  Test results and coverage are uploaded as an artifact.
- **API image:** builds the Docker image, starts it against a PostgreSQL service, and checks both
  health endpoints and that it runs as a non-root user.
- **Frontend:** `npm ci`, Prettier and ESLint checks, the unit tests, and a production build.

**Deployment:** after CI passes on `main`, [.github/workflows/deploy.yml](.github/workflows/deploy.yml) migrates the
database, deploys the API to Render and then the frontend to Vercel. How it's set up, rollback and the
architecture are in [docs/deployment.md](docs/deployment.md).

NuGet lock files (`packages.lock.json`) are committed. After adding or upgrading a package,
run `dotnet restore` and commit the updated lock files. Otherwise CI fails.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 1 | Repository hygiene: `.gitignore`, secrets out of config, shared build props, central package management, CI, docs | done |
| 2 | Data model reconciled with the design docs; PostgreSQL; a single EF Core migration and code-based seeding; SQL scripts retired | done |
| 3 | Backend: (a) platform: problem details, validation, health checks, security headers, CORS, packages; (b) auth hardening; (c) thin controllers over services and DTOs | done |
| 4 | Missing features: (a) appointment and order status flows with wallet payments and refunds; (b) reviews, lab test catalogue and results, vet availability; (c) medical records and file storage with ownership | done |
| 5 | Frontend: (a) foundations: signals and OnPush for the zoneless app, typed forms, ESLint and Prettier, accessibility, tests; (b) the missing screens: booking with slot and test pickers, vet hours editor, orders | done |
| 6 | (a) PostgreSQL integration tests and the API's Docker image; (b) deployment to Vercel, Render and Neon, continuous deployment | done |
| 7 | Roles: (a) each role sees only the data connected to it; (b) menus, pages and dashboards per role; (c) stock and prices for pharmacies, tests and fees for labs, staff accounts, labs, pharmacies and the medicine and lab test catalogue for admins | done |
| 8 | Interface: a design of its own ([docs/ui.md](docs/ui.md)), a home for each role, and every page rebuilt around what someone opens it for; a demo clinic written by hand | done |

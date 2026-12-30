# Testing

The tests come in four layers. Each layer catches mistakes the layer above it can't see.

| Layer | Where | Database | Catches |
|---|---|---|---|
| Unit | `OlaVet.Tests/Domain`, `OlaVet.Tests/Application` | EF Core in-memory | Business rules: who may do what, the status workflows, payments and refunds |
| API | `OlaVet.Tests/Api` | none, or in-memory | The HTTP pipeline: routing, binding, status codes, headers, auth, rate limits, CORS |
| Integration | `OlaVet.Tests/Integration` | **real PostgreSQL 17** | Queries PostgreSQL can't translate, unique indexes, check constraints, row versions, transactions, migrations |
| Frontend | `olavet-frontend/src/**/*.spec.ts` | none (HTTP faked) | What each screen shows and sends, and which actions it offers to each role |

The in-memory provider runs LINQ in .NET and enforces no indexes or constraints. So some code passes
every unit test and still fails on the real database. Two examples:

- the species chart's `GroupBy` couldn't be translated to SQL, and returned a 500;
- sign-up stored a missing phone number as `""` against a unique index, so the second owner who signed
  up without a phone got 409.

The integration layer exists to catch problems like these.

## The frontend tests

They open a page as its reader has it, play the API, press what it says on the button, and read the screen.
[`src/testing`](../olavet-frontend/src/testing/index.ts) has what most of them need: `TestPage.open`,
`signIn`, `pageOf`, `textOf`. They don't look at signals, CSS classes or the component's own methods, so
a page can be rebuilt without rewriting its tests.

## The integration tests

- **Migrations:** builds a fresh database with the real migrations and compares the result with the
  model. Running the migrations a second time must change nothing, and the roles and permissions must
  match `RoleDefinitions`.
- **Read endpoints:** fills a database with the demo seeder, then calls every GET endpoint:
  - as an admin, where every call must succeed;
  - as an owner, a vet, a lab technician and a store manager, where no call may return a 500.

  A guard test fails if someone adds a GET endpoint without listing it.
- **Races:**
  - two owners book the same slot: one wins, the other gets 409 and pays nothing;
  - two bookings spend from one wallet: the wallet can't pay twice, and the ledger still matches the
    balance;
  - two orders compete for the last unit: stock never goes below zero.
- **Files:** a 200 kB attachment survives the round trip through `bytea`, and deleting its record leaves
  no orphan behind.
- **Sign-up:** many owners can register without a phone number, a household can share one phone, and an
  email can have only one account.

Each test class gets its own database, created on the server and dropped afterwards.

## Running them

They need a PostgreSQL server. They find one in this order:

1. **`OLAVET_TEST_POSTGRES`**: a connection string to a server you run yourself. Each test class
   creates and drops its own `olavet_it_*` database there, so point it at a throwaway server, never
   at Neon or any database you care about.

   ```powershell
   $env:OLAVET_TEST_POSTGRES = "Host=localhost;Port=54329;Username=postgres;Password=unused;Database=postgres"
   dotnet test OlaVet.slnx
   ```

2. **Docker:** if Docker is running, Testcontainers starts a `postgres:17-alpine` container and
   removes it when the run ends. CI does this.

With neither, the integration tests are **skipped** and the reason is shown. Everything else still
runs. CI sets `OLAVET_REQUIRE_POSTGRES_TESTS=true`, so there they fail instead of skipping.

### A throwaway PostgreSQL without Docker (Windows)

The zonky project publishes portable PostgreSQL builds on Maven Central (about 24 MB):

```bash
curl -O https://repo1.maven.org/maven2/io/zonky/test/postgres/embedded-postgres-binaries-windows-amd64/17.12.0/embedded-postgres-binaries-windows-amd64-17.12.0.jar
unzip embedded-postgres-binaries-windows-amd64-17.12.0.jar      # contains postgres-windows-x86_64.txz
mkdir pg && tar -xJf postgres-windows-x86_64.txz -C pg
pg/bin/initdb -D pgdata -U postgres -A trust -E UTF8 --locale=C
pg/bin/pg_ctl -D pgdata -o "-p 54329 -c listen_addresses=localhost" -l pg.log start
```

`-A trust` lets anyone on this machine connect without a password. That is fine for a test server
that only listens on `localhost`, and never acceptable anywhere else. Stop it with
`pg/bin/pg_ctl -D pgdata stop`.

## The API image

CI also builds the Docker image and runs it against a PostgreSQL service. The image must:

- start;
- pass its startup checks (it fails fast on a missing setting or an unknown time zone);
- answer `/health/live`, and `/health/ready`, which makes a round trip to the database;
- run as the non-root `app` user.

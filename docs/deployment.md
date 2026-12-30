# Deployment

The live site is **https://olavet.vercel.app**, with the API at https://olavet-api.onrender.com.
Everything runs on free plans:

```
browser ──► Vercel (project olavet: the static Angular build)
              │  /api/*  rewrite (same origin: the refresh cookie stays first-party)
              ▼
            Render (service olavet-api: the Docker image, Ohio)
              │
              ▼
            Neon (project OlaVet: PostgreSQL 17, AWS us-east-2 / Ohio)
```

- **Frontend: Vercel** serves the build and forwards `/api/*` to the API
  ([vercel.json](../olavet-frontend/vercel.json)). To the browser the API is on the same site, so
  there's no CORS and the `HttpOnly` refresh cookie (`SameSite=Strict`, `Path=/api/auth`) is
  first-party. See [auth.md](auth.md).
- **API: Render** builds and runs the [Dockerfile](../Dockerfile). Its settings are recorded in
  [render.yaml](../render.yaml).
- **Database: Neon.** There is **one database**, used both by the live site and for local
  development. This is a learning project, so a separate production copy isn't worth the extra setup.
  The deploy workflow applies migrations; the app doesn't on startup.
- **Deployments: GitHub Actions.** Once CI passes on `main`,
  [deploy.yml](../.github/workflows/deploy.yml) runs these steps in order:
  1. migrate the database;
  2. ask Render to deploy *that commit* of the API, and wait until `/version` reports it;
  3. build the frontend and upload it to Vercel;
  4. smoke-test through Vercel.

  Neither Render nor Vercel deploys on its own. Render's auto-deploy is off, and Vercel isn't
  connected to the repository at all: the workflow builds the frontend and uploads the result with
  the Vercel CLI. Otherwise the frontend could go live before the API it depends on.

## Day to day

- **Deploying:** merge a pull request into `main`. CI runs, then Deploy runs automatically. To run
  it again, open **Actions → Deploy → Run workflow**.
- **Pausing automatic deploys:** set the repository variable `DEPLOY_ENABLED` to anything but
  `true` (**Settings → Secrets and variables → Actions → Variables**). You can still deploy by hand.
- **Migrations:**
  - They must be **backward compatible**, because the old API keeps running against the new schema
    until the new API is live.
  - To rename or drop something, do it in two releases: first stop using it, then remove it.
  - `MedicalRecordFiles` shows the pattern: it refuses to drop columns that still hold data.
  - The live site and your machine share the database, so `dotnet ef database update` run locally
    changes the live schema too. Only apply a migration locally if the code that's live can cope
    with it, which a backward-compatible migration can.
- **Seeding:** the database already has the admin account and the demo data. Both seeders are
  idempotent; to run one again, see "Running locally → Database" in the [README](../README.md).
- **Rolling back:**
  - **API:** in Render's **Events** list, choose **Rollback** on the previous deploy.
  - **Frontend:** in Vercel's **Deployments** list, choose **Promote** on the previous deployment.
  - **Database:** migrations only move forward. To undo one, write a new migration that reverses it.
- **Logs:** Render's **Logs** tab shows the API's logs as JSON, one line per event, each with the
  request's trace id. A user who hits an error sees the same `traceId` in the response.

## How it is set up

The services were created through the Render, Vercel and Neon APIs, not from their dashboards.
This section records what exists, so it can be checked or rebuilt.

### Render: service `olavet-api`

- Docker runtime, free plan, region Ohio, built from `main` of this public repository.
- Health check `/health/live`; auto-deploy off.
- Environment:
  - from [render.yaml](../render.yaml): `PORT`, `ASPNETCORE_ENVIRONMENT`,
    `ForwardedHeaders__ForwardLimit`;
  - `ConnectionStrings__DefaultConnection`: the Neon connection string;
  - `CorsSettings__AllowedOrigins__0`: `https://olavet.vercel.app`;
  - `JwtSettings__SecretKey`: a random 256-bit key, generated once. Changing it signs everyone out.

To rebuild it from scratch, choose **New → Blueprint** in the Render dashboard, select
`render.yaml`, and fill in the two values it asks for.

### Vercel: project `olavet`

Framework preset Angular. The build settings, rewrites and headers all come from
[vercel.json](../olavet-frontend/vercel.json). The project has no Git connection.

### GitHub: the `production` environment

Only `main` can deploy to it.

| Secret | What it is |
|---|---|
| `DATABASE_URL` | the Neon connection string, in Npgsql's key-value form |
| `RENDER_API_KEY` | a Render API key, used to start a deploy of a given commit |
| `VERCEL_TOKEN` | a Vercel token, used by the Vercel CLI |

| Variable | Value |
|---|---|
| `API_URL` | `https://olavet-api.onrender.com` |
| `APP_URL` | `https://olavet.vercel.app` |
| `RENDER_SERVICE_ID` | the `olavet-api` service's id (`srv-…`) |
| `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | which Vercel account and project to deploy to |

The repository variable `DEPLOY_ENABLED` = `true` turns on automatic deploys after CI.

### Changing a secret

- **Database password:** reset it in Neon (**Roles → Reset password**). Then put the new
  connection string in all three places that hold it:
  - your user-secrets: `dotnet user-secrets set "ConnectionStrings:DefaultConnection" "<new>" --project OlaVet.API`;
  - Render's `ConnectionStrings__DefaultConnection`;
  - GitHub's `DATABASE_URL`.
- **Render or Vercel key:** create a new one, replace the GitHub secret, then revoke the old one.

## Things to know

- **Cold starts:** a free Render service sleeps after 15 minutes without traffic, and the first
  request after that takes about a minute. Neon's free plan also scales to zero; the API retries
  transient database errors, so a cold database delays a request rather than failing it.
  - **A visitor** gets the sign-in page at once. It asks for `/api/health` (Vercel rewrites that to the
    API's `/health/live`), so the API wakes up while they type.
  - **Someone with a session** has to wait for the API, because only it can read the cookie. Until then
    [`index.html`](../olavet-frontend/src/index.html) shows the name and, after three seconds, why it takes long.
  - **Any page** that loads for more than six seconds says the same under its placeholder lines.
- **Two proxies:** Vercel's edge and Render's proxy each add an `X-Forwarded-For` entry, so
  production sets `ForwardedHeaders__ForwardLimit=2`. With the default of 1, every request would seem
  to come from a Vercel server, and all visitors would share one rate-limit bucket.
  - **The trade-off:** someone calling the `onrender.com` URL directly, bypassing Vercel, can choose
    the address the app sees.
  - **Still protected:** that only weakens the per-IP limits for such callers. The per-account
    lockout after failed sign-ins still applies.
  - **To close the gap:** put the API behind its own domain with a proxy that strips client-sent
    `X-Forwarded-For` headers.
- **Health checks:**
  - Render checks `/health/live`, which tells it the process is up.
  - `/health/ready` also makes a round trip to the database. The deploy workflow calls it once the
    new version is running.
  - `/version` reports the running commit, from `RENDER_GIT_COMMIT`.
- **Secrets, in one place:**

  | Secret | Lives in |
  |---|---|
  | Database password | Neon; your user-secrets; Render; GitHub `production` environment |
  | JWT signing key | Render (your machine has its own, for local runs) |
  | Render API key, Vercel token | GitHub `production` environment |
  | Admin and demo passwords | your user-secrets (the seeders read them) |

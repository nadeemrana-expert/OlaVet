# Authentication

OlaVet uses short-lived **access tokens** (JWT) together with long-lived, rotating **refresh tokens**
kept in an HttpOnly cookie. This page explains how it works and why each piece is there.

## The flow

```mermaid
sequenceDiagram
    participant B as Browser (Angular)
    participant A as API /api/auth

    B->>A: POST /login {email, password}
    A-->>B: 200 {accessToken, roles, ...} + Set-Cookie olavet_refresh (HttpOnly)
    Note over B: access token kept in memory only

    B->>A: GET /api/pets with Authorization: Bearer <access token>
    A-->>B: 200

    Note over B: 15 minutes later the access token has expired
    B->>A: GET /api/pets with Bearer <expired>
    A-->>B: 401 + Token-Expired: true
    B->>A: POST /refresh-token (cookie sent automatically)
    A-->>B: 200 {new accessToken} + Set-Cookie (new, rotated refresh token)
    B->>A: retry GET /api/pets
    A-->>B: 200

    Note over B: page reload: memory is empty
    B->>A: POST /refresh-token (on startup)
    A-->>B: 200, signed in again

    B->>A: POST /logout
    A-->>B: 204 + cookie deleted, refresh token revoked
```

## Design decisions

### Two tokens with different jobs

| | Access token | Refresh token |
|---|---|---|
| What it is | A signed JWT: user id, roles, permissions, profile ids | 256 random bits, meaningless on its own |
| Lifetime | 15 minutes (`JwtSettings:AccessTokenExpiryMinutes`) | 7 days, renewed on every use (`RefreshTokenExpiryDays`) |
| Where the client keeps it | JavaScript memory | An `HttpOnly` cookie, which scripts can't read |
| Sent with | Every API call (`Authorization: Bearer`) | Only requests to `/api/auth` (the cookie's `Path`) |
| Checked by | The signature alone, with no database lookup | A database lookup, so it can be revoked |

A stolen access token stops working within minutes. A refresh token is far harder to steal, because
page scripts never see it, and it can be revoked the moment anything looks wrong.

### Not in localStorage

Anything in `localStorage` can be read by any script running on the page, including one injected
through an XSS bug, and it survives until it is explicitly removed. Keeping the access token in memory
means it disappears when the tab closes. A page reload calls `POST /api/auth/refresh-token` to get a new
one (`AuthService.restoreSession`, run by `provideAppInitializer`).

The one thing kept there is a note that this browser has a session (`olavet_has_session`). It opens nothing;
it only tells the start whether to wait for that answer or to show the sign-in page at once.

### Refresh tokens are stored hashed

The database stores the SHA-256 of each refresh token (`refresh_tokens.token_hash`), never the token
itself. Someone who can read the database therefore can't use the tokens in it, the same idea as
password hashing.

SHA-256 is used rather than BCrypt. BCrypt's slowness is there to protect guessable passwords, but a
256-bit random token can't be guessed, and every refresh needs a fast, indexed lookup.

### Rotation and reuse detection

Every refresh revokes the presented token and issues a new one. If a revoked token is presented again,
someone has a copy of it. Every session of that user is then revoked, which also locks out whoever stole
it. A reuse within `RefreshTokenReuseGraceSeconds` (30 seconds) is treated as two tabs refreshing at the
same moment: that request fails, but nothing is revoked.

The Angular `AuthService.refresh()` shares a single in-flight request between callers, so a burst of
401s within one tab produces exactly one refresh.

### Same-origin through a proxy, so the cookie is first-party

The browser only ever calls `/api/...` on **the frontend's own origin**:

| Environment | How `/api` reaches the API |
|---|---|
| Development | The Angular dev server proxies it to `http://localhost:5027` ([proxy.conf.json](../olavet-frontend/proxy.conf.json)) |
| Production | A Vercel rewrite (`olavet-frontend/vercel.json`) proxies it to the API on Render; see [deployment.md](deployment.md) |

If the frontend called `https://<api>.onrender.com` directly, the refresh cookie would be a third-party
cookie. Safari and Firefox block those by default, and Chrome is restricting them. Through the proxy
the cookie is first-party, so it can use the strictest setting.

### Cookie attributes

| Attribute | Value | Why |
|---|---|---|
| `HttpOnly` | yes | Invisible to JavaScript |
| `Secure` | yes, whenever the original request was HTTPS | Never sent over plain HTTP. In production it's always HTTPS; forwarded headers tell the API so |
| `SameSite` | `Strict` | Never sent on requests that start on another site, which stops CSRF |
| `Path` | `/api/auth` | Not sent with ordinary API calls |
| `Expires` | The refresh token's expiry | The cookie disappears when the session would anyway |

### Roles and registration

- **Self-registration always creates a PetOwner.** Any role the client sends is ignored.
- **Vet, LabTechnician and StoreManager accounts** are created by an admin with
  `POST /api/auth/create-staff-account`, linked to an existing vet, lab or store (`EntityId`).
  Staff roles can read other people's data, so nobody can grant themselves one.
- **Admins manage them under Staff Accounts.** Deactivating an account (`PATCH /api/staff/{id}`) blocks
  sign-in and revokes its refresh tokens. An access token already issued works until it expires, at most
  15 minutes. Nothing the person did is deleted, and the account can be reactivated.
- **Deactivating a vet also stops new bookings** (`Vet.TakesBookings`): owners no longer find them, and the API
  refuses slots and bookings. Visits already booked and paid for stay, because cancelling moves money. Staff
  Accounts shows how many are left and links to them; cancelling one refunds the owner. A vet who never had
  an account can still be booked.
- **Closing a lab or pharmacy** (`PATCH /api/labs/{id}`, `PATCH /api/stores/{id}`, admins only) works alike:
  `IsActive` is false, only admins find it in lists, and the API refuses new visits and orders. Those already paid
  for stay, and its staff keep their accounts to finish them. Its page still opens, because past visits and orders
  link to it. Reopening it brings everything back.
- **First passwords:** the admin chooses one, and the person replaces it under **Change password** in the
  user menu. The app doesn't force them to.

### Who sees what: permissions, then need to know

Authorization happens in two layers:

1. **Permission:** the controller's `[HasPermission]` decides whether a role may use an endpoint at all. The
   grants are in `RoleDefinitions`; a role gets only permissions that some endpoint uses.
2. **Scope:** the service decides which records come back. For pets and pet owners this is the
   `CareScope`, which is based on appointments:

| Signed in as | Pets | Pet owners |
|---|---|---|
| Pet owner | their own | themselves |
| Vet | pets they have an appointment with, in any status (their patients) | those pets' owners (their clients) |
| Lab technician | pets booked at their lab | (no directory) |
| Store manager | none | none |
| Admin | all | all |

- **Applies everywhere pets and owners are read:** lists, search, by id, by owner, by species, and
  the dashboard's species chart. The same appointment rule decides which medical records a vet may
  read ([data-model.md §14](data-model.md#14-medical-records-and-who-may-see-them)).
- **What a vet sees of a client:** the client's profile, and only the client's pets that are the
  vet's patients.
- **Money stays private:** the wallet balance, wallet history and payment summary are shown only to
  the owner and to admins.
- **Reviews:**
  - an admin's recent reviews cover every vet, lab and pharmacy;
  - a vet, lab technician or store manager sees the reviews about their own practice;
  - a pet owner sees the reviews they wrote.
- **Changing a practice's own data:** a pharmacy manager edits only their pharmacy's stock and prices, and
  a lab technician only their lab's tests and fees. These pages are public to signed-in users, so someone
  else's answers **403** rather than 404.
- **Out of scope looks like missing:** a record outside your scope answers **404**, as if it didn't
  exist, so ids can't be probed.

### Other protections

- **Passwords:** BCrypt (cost 12). The policy is at least 8 characters, with upper case, lower case, a
  digit and a symbol, and at most 72 (BCrypt only reads 72 bytes). It's defined once, in `AuthRules`.
- **Lockout:** 5 wrong passwords lock the account for 15 minutes. The rate limit allows 10 login or
  registration attempts per IP address every 5 minutes.
- **No user enumeration:** an unknown email and a wrong password get the same message, and the same
  response time, because an unknown email still runs a BCrypt comparison against a dummy hash.
- **Logout** needs only the cookie. A user whose access token has already expired can still sign out.
- **Changing the password** revokes every session.
- **Audit IPs** come from the connection after the forwarded-headers middleware, never from a raw
  `X-Forwarded-For` header, which any client could forge.

## Endpoints

| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /api/auth/register` | none (rate-limited) | Create a pet-owner account; signs in |
| `POST /api/auth/login` | none (rate-limited) | Sign in |
| `POST /api/auth/refresh-token` | refresh cookie | New access token; rotates the cookie |
| `POST /api/auth/logout` | refresh cookie | Revoke this session; delete the cookie |
| `POST /api/auth/change-password` | bearer | Change password; revokes all sessions |
| `GET /api/auth/me` | bearer | Current user, roles and permissions |

Every response that signs someone in (register, login, refresh) and `/auth/me` also carry the caller's
own profile ids: `petOwnerId`, `vetId`, `labId` and `storeId`, each null unless linked. They are the
same ids as in the access token. The app uses them to fill in "my pets" or "my hours" instead of asking
for an id; the API never trusts them from a request, it reads them from the token.
| `POST /api/auth/create-staff-account` | bearer, Admin | Create a Vet, LabTechnician or StoreManager account |
| `GET /api/staff`, `PATCH /api/staff/{id}` | bearer, `admin.users` | List staff accounts; deactivate or reactivate one |

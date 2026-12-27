# OlaVet frontend

Angular 21 single-page app for OlaVet. Setup, configuration and the overall roadmap are
documented in the [root README](../README.md).

## Commands

| Command                     | What it does                                                   |
| --------------------------- | -------------------------------------------------------------- |
| `npm ci`                    | Install the exact dependency versions from `package-lock.json` |
| `npm start`                 | Start the dev server on http://localhost:4200                  |
| `npm test -- --watch=false` | Run the unit tests once (Vitest)                               |
| `npm run lint`              | ESLint, including the template accessibility rules             |
| `npm run format`            | Format everything with Prettier (`format:check` only checks)   |
| `npm run build`             | Make a production build into `dist/olavet-frontend/browser`    |

CI runs `format:check`, `lint`, the tests and the production build on every pull request.

On Windows, run the tests from PowerShell or cmd. From Git Bash the drive letter comes through in lower
case (`f:/...`) and Vitest fails with "failed to find the runner".

## Structure

```
src/app/core/       Singletons: services, interceptors, guards, models, constants
src/app/features/   One folder per feature, each lazy-loaded through its *.routes.ts
src/app/layout/     The app shell, header and sidebar
src/app/shared/     Reusable components and pipes
src/environments/   Per-environment settings, such as the API URL
```

## Conventions

- **Zoneless, signals and OnPush.** The app doesn't load zone.js, so Angular re-renders a component only
  when a signal it reads changes, an input changes, or one of its template event handlers runs. An HTTP
  response that sets a plain field is never shown. So every piece of state a template reads is a
  `signal()` or `computed()`, every component is `OnPush`, and ESLint enforces both.
- **Lists that reload** (search, paging, filters) derive the query from signals and load it through
  `toObservable(...)` + `switchMap`, so a slow answer to an old query can't overwrite a newer one (see
  `features/vets/vet-list`).
- **Forms** are typed reactive forms (`NonNullableFormBuilder`); request bodies use the interfaces in
  `core/models`, which mirror the API's DTOs. No `any`.
- **Session.** `AuthService.currentUser()`, `isAuthenticated()` and `roles()` are signals. Show an action
  only when `hasPermission(...)` says the API would allow it; the API still checks every request.
- **Accessibility.** Anything clickable is a `<button>` or a link, every button has a `type`, and every
  form control has a label. The template accessibility rules in ESLint catch most slips.

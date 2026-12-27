# OlaVet frontend

Angular 21 single-page app for OlaVet. Setup, configuration and the overall roadmap are
documented in the [root README](../README.md).

## Commands

| Command                     | What it does                                                   |
| --------------------------- | -------------------------------------------------------------- |
| `npm ci`                    | Install the exact dependency versions from `package-lock.json` |
| `npm start`                 | Start the dev server on http://localhost:4200                  |
| `npm test -- --watch=false` | Run the unit tests once (Vitest)                               |
| `npm run build`             | Make a production build into `dist/olavet-frontend/browser`    |

## Structure

```
src/app/core/       Singletons: services, interceptors, guards, models, constants
src/app/features/   One folder per feature, each lazy-loaded through its *.routes.ts
src/app/layout/     The app shell, header and sidebar
src/app/shared/     Reusable components and pipes
src/environments/   Per-environment settings, such as the API URL
```

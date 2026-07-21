# STATIC_RUNTIME_CONTRACT — GitHub Pages Build

The GitHub Pages artifact MUST be servable as static files with no server
runtime. This contract is enforced by automated checks added in Phase 1.

## Hard requirements

- No server imports in the client bundle; no server runtime required to play.
- No calls to `/api/rooms` (or any `/api/*`) in the static runtime.
- No secrets, no environment bindings (`env.DB`, `env.ASSETS`, `env.IMAGES`).
- Base path `/Haikyuu-Vaboca/` comes from a single config source; no hardcoded `/` roots or `/cards/...` absolute asset URLs.
- Asset URLs, `manifest.webmanifest`, service worker scope, and navigation all resolve under the project subpath.
- Refreshing any route must not 404 (SPA fallback, e.g. `404.html`/hash or copied `index.html`).
- Include `.nojekyll` in the artifact if needed so underscore paths are served.
- Deploy via GitHub Actions with Pages source = GitHub Actions.
- Online controls hidden or shown as "Online mode — Coming later".
- Local save uses browser storage with a schema version and migration.
- Service worker versions its cache and never traps stale HTML unrecoverably.

## Server-only modules — must NOT be imported into the Pages bundle

| Path | Why |
|---|---|
| `app/api/rooms/route.ts` | D1 + drizzle room API (server-only) |
| `worker/index.ts` | Cloudflare Worker entry (SSR + image optimization) |
| `db/index.ts`, `db/schema.ts` | D1 access + schema |
| `drizzle/**`, `drizzle.config.ts` | D1 migrations/config |
| `cloudflare-env.d.ts` | Worker binding types |
| `@cloudflare/vite-plugin` (in `vite.config.ts`) | Worker/Miniflare wiring |
| `app/components/LobbyScreen.tsx`, `app/components/OnlineSetup.tsx` | Online room UI |
| `/api/rooms` `fetch` paths in `app/page.tsx` (~L98/L149/L187) | Online networking |

Safe to ship (already client-only): `lib/game-engine.ts`, `app/game-data.ts`,
`app/data/cards.json`, `public/cards/**`, and the non-online screens
(`HomeScreen`, `DeckBuilder`, `PlayScreen`, `MatchScreen`, `Shell`, card components).

## Base-path fixes required (Phase 1)

- Route all card image URLs through an asset-URL helper (drop hardcoded `/cards/...`).
- `manifest.webmanifest`: `start_url`, `scope`, shortcut URLs under `/Haikyuu-Vaboca/`.
- `public/sw.js`: `APP_SHELL` and cache paths under the subpath; SW registered at the subpath-relative `sw.js`.
- Configure `basePath`/`assetPrefix` (or the static-build equivalent) from one config value.

## Automated static checks (Phase 1 deliverable)

- `index.html` references the correct base path.
- All JS/CSS/card URLs resolve under the subpath.
- No `/api/rooms` string in the static runtime output.
- No `localhost` or Windows absolute paths in the artifact.
- Service worker cache is versioned.

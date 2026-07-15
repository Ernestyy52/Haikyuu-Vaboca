# Initial Game Audit

Date: 2026-07-15

## Scope and source of truth

This audit covers the existing local game in this repository. The existing card catalog,
deck builder, rules engine, assets, AI, save data, and online-room implementation remain
the source of truth. No gameplay rules were changed while preparing this audit.

## Project inventory

| Area | Finding |
| --- | --- |
| Framework | React 19 application using Vinext/Vite with Next-compatible App Router APIs |
| Entry point | `app/page.tsx` |
| Build | `vinext build` via `npm run build` |
| Package manager | npm with `package-lock.json` |
| Routing | Single-screen client application; query-string shortcuts for play/decks |
| Main menu | `HomeScreen`, shell navigation, PWA install prompt |
| Collection and deck builder | 385 audited Vobaca images; 40-card deck; Event limit of 8 |
| Storage | LocalStorage for deck/profile; D1-backed online match rooms when the worker is available |
| Battle and bot | Existing reducer in `lib/game-engine.ts` and AI command selection |
| Game rules | Deck validation, Mulligan, Set Cards, Block/Guts handling, Lost and Event handling are engine-owned |
| Assets | Vobaca card artwork is in `public/cards/vobaco`; no asset deletion is required |
| Mobile | Responsive CSS, PWA manifest and service worker are present |
| Backend | Cloudflare Worker/D1 route at `app/api/rooms`; D1 schema in `db/schema.ts` |
| Git | Existing repository on `main`, origin is `Ernestyy52/Haikyuu-Vaboca` |

## Validation performed

- `npx tsc --noEmit`: PASS.
- `npm run lint`: PASS with 3 pre-existing `no-img-element` performance warnings and no errors.
- The existing full build and test suite had passed immediately before this audit; the suite covers the production build, catalog coverage, deck contract and game-engine flow.
- Catalog evidence: 385 catalog entries and 385 Vobaca WebP image assets are tracked by the existing test suite.

## Findings to address

1. **GitHub Pages cannot run the current server route or D1 binding.** The current build produces server/worker output and `/api/rooms` relies on Cloudflare D1. GitHub Pages needs a static client path using a local mock service; the Cloudflare path should remain available for a server-capable deployment.
2. **Repository base-path support is missing.** Public asset URLs, the PWA manifest and the service worker assume `/`. These must be made safe for `/Haikyuu-Vaboca/` before a Pages deployment.
3. **Development-only Windows paths exist in analysis/import tools.** They are present in catalog provenance and the legacy extractor default, not in the runtime card catalog. They must not be used by deployed code.
4. **The working tree already contains intentional uncommitted game-rule/catalog work.** It is preserved as part of this task; no unrelated files will be staged.
5. **No Supabase implementation currently exists.** Any Supabase integration must be optional and fall back to browser-local mock services without credentials.

## Security and repository checks

- No `.env` file was found or inspected.
- No runtime secret, access token, service-role key, or password was found in the application source reviewed for this audit.
- `.gitignore` already excludes dependencies, environment files, dist output and Cloudflare local state. It will be expanded with the requested generic cache/log/temp patterns before publishing.
- The card source provenance contains local Windows paths in analysis data only. The runtime catalog points to web assets under `/cards/vobaco/`.

## Implementation decisions

- Preserve the current match reducer and AI without reimplementing battle rules.
- Add the social lobby as an independent client module and expose it from the existing shell.
- Use `BroadcastChannel` with a `storage` fallback for local two-tab presence, friends and challenges.
- Keep real Supabase adapters opt-in via public browser environment variables; do not add credentials to the repository.
- Document GitHub Pages as a static/mock mode and keep Cloudflare D1 rooms as the existing server mode.

## Known limitations at audit time

- The existing online-room route requires a Cloudflare Worker/D1 deployment and will not be available on GitHub Pages.
- No top-down lobby, friend system, presence system or challenge system exists yet.
- GitHub Pages deployment workflow and Pages-specific runtime verification do not exist yet.

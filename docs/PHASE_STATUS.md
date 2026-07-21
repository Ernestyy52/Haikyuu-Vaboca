# PHASE_STATUS — Haikyuu Vaboca Static Pages Edition

Single source of truth for phase progress. One short report per phase. Do not
duplicate reports across files.

Repository: `https://github.com/Ernestyy52/Haikyuu-Vaboca.git`
Working branch: `feature/core-game-v1-pages`
Draft PR #1 (`feature/multiplayer-social-lobby`): reference only — do NOT merge/cherry-pick wholesale.

---

## PHASE 0 — Baseline, Audit and Recovery Plan — COMPLETE

### Baseline gate (real results)

| Command | Result | Notes |
|---|---|---|
| `npm ci` | PASS | exit 0 |
| `npm run lint` | PASS | 0 errors, 3 `@next/next/no-img-element` warnings (CollectionCard, HomeScreen, MatchCard) |
| `npx tsc --noEmit` | PASS | clean |
| `npm test` | PASS | runs `vinext build` then `node --test`; 15/15 tests pass |
| `npm run build` | PASS | produces `dist/{client,server}` — an **SSR Cloudflare Worker** build, not static |

No standalone `typecheck`, `build:pages`, or `test:pages` scripts exist yet (added in Phase 1).

### Architecture reality (the core gap)

Current app is **Next.js 16 via `vinext` 0.0.50 + Cloudflare Worker + D1**, not a static site.
- SSR entry: `worker/index.ts` (image optimization + app-router handler, needs `env.DB`, `env.ASSETS`, `env.IMAGES`).
- Online play: `app/api/rooms/route.ts` (drizzle-orm on D1) + client `fetch("/api/rooms")` in `app/page.tsx` (lines ~98/149/187).
- All **core gameplay + AI is already client-side** in `lib/game-engine.ts` (1573 LOC) and driven from `app/page.tsx` (`"use client"`). This is the good news: local vs-AI play does not need the server.

### Server-only surface (must NOT enter the static Pages bundle)

- `app/api/rooms/route.ts`
- `worker/index.ts`
- `db/index.ts`, `db/schema.ts`, `drizzle/**`, `drizzle.config.ts`
- `cloudflare-env.d.ts`, `@cloudflare/vite-plugin` usage in `vite.config.ts`
- Online UI: `app/components/LobbyScreen.tsx`, `app/components/OnlineSetup.tsx`, and the `/api/rooms` fetch paths in `app/page.tsx`

(See `docs/STATIC_RUNTIME_CONTRACT.md` for the full contract.)

### Base-path risks for `/Haikyuu-Vaboca/`

- Card images hardcoded absolute: `card.file = "/cards/vobaco/..."` in `app/data/cards.json` (rendered raw via `<img src={card.file}>`).
- `public/manifest.webmanifest`: `start_url:"/"`, `scope:"/"`, shortcuts `/?screen=play`.
- `public/sw.js`: `APP_SHELL = ["/", "/manifest.webmanifest"]`; SW registered at `/sw.js` in `app/page.tsx`.
- No `basePath`/`assetPrefix` configured anywhere.

### Support inventory (generated from `app/data/cards.json`)

- **Total cards:** 385 — 310 `character`, 75 `event`.
- **Modeled effects (`effectSpec` present):** 43 — all `op:"sequence"` (`automationLevel: safe-unconditional-effects`), composed of nested `draw` / `modifyPower` ops resolved on `onPlay`.
- **Unmodeled (core-rules only):** 342 (`automationLevel: core-rules-and-timing`) — play by stats/timing, no special effect logic. Test confirms unmodeled Events resolve safely without changing phase.
- **Keywords field:** empty on every card (Doshat / One Touch / Feint / Block Out / etc. not yet tagged — Phase 3 work).
- **Timings:** receive 33, attack 30, draw 21, block 16, serve 6, toss 4.
- **Canonical engine API already exists:** `getLegalCommands`, `applyCommand`, `chooseAiCommand`, `sanitizeMatchForPlayer`, `validateDeck`, `createMatch`, `GameRuleError`, `RULESET_VERSION` (`break-official-2026-07-15.2`), `CATALOG_VERSION`.
- **Decks:** `createDefaultDeck()` (All Court 40) + `buildPresetDeck(quick|wall|serve|balance)`; no curated verified-pool starter set yet (Phase 3).

### Test loop commands

- Fast loop (engine only, no build): `npm run test:engine`
- Full gate (build + all tests): `npm test`
- Add to gate in later phases: `npm run lint`, `npx tsc --noEmit`, `npm run build:pages`, `npm run test:pages`.

### Known limitations / open questions carried forward

- The whole build pipeline is Cloudflare-Worker-shaped; Phase 1 must produce a **static** artifact (likely a separate Vite/static entry or `next` static export path) without deleting the worker/online code, only excluding it from the Pages bundle.
- Whether `vinext` can emit a fully static export, or whether a dedicated static entry is needed, is the key Phase 1 decision.
- Online (rooms/D1) stays in-repo as reference; must be hidden or shown as "Online mode — Coming later" in the Pages build.

### No gameplay behavior changed in Phase 0. Docs + branch only.

### Next

```text
Read Phase 1 and PHASE_STATUS. Make GitHub Pages a static, subpath-safe build with no runtime API dependency. Add tests and deployment workflow. Do not touch social features. Test, commit, stop.
```

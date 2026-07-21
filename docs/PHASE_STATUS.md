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

### Next → Phase 1 (done below)

---

## PHASE 1 — GitHub Pages Static Foundation — COMPLETE

### Approach

`vinext`'s `output: "export"` is not viable here: `app/layout.tsx` and
`app/chatgpt-auth.ts` use `next/headers` (dynamic) and `app/api/rooms` is a
dynamic route — all reject static export. Instead, added a **dedicated Vite
static SPA build** that renders the *existing* `<Home/>` client app unchanged
(reuse, not duplication). Vite is already the underlying bundler, so
`import.meta.env.BASE_URL` works in both the worker and Pages builds.

### Changed

- `vite.pages.config.ts` — static build: `base` (single source, default `/Haikyuu-Vaboca/`, overridable via `PAGES_BASE`), `__ONLINE_ENABLED__: false`, `@` alias, `outDir: dist-pages`.
- `index.html` + `src/pages-main.tsx` — SPA shell + entry mounting `app/page.tsx`.
- `app/asset-url.ts` — `assetUrl()` helper; all card `<img>` + the SW registration now resolve under `BASE_URL` (no hardcoded `/cards/...` or `/sw.js`).
- `app/page.tsx` — online (`/api/rooms`) gated behind compile-time `__ONLINE_ENABLED__`; dead-code-eliminated from the static bundle.
- `app/components/PlayScreen.tsx` — shows "โหมดออนไลน์ — เร็ว ๆ นี้" when online disabled.
- `vite.config.ts` — worker build defines `__ONLINE_ENABLED__: true` (online kept).
- `public/manifest.webmanifest`, `public/sw.js` — subpath-relative; SW resolves shell from its own scope, network-first HTML, cache bumped to `haikyu-card-arena-v3-pages`.
- `scripts/postbuild-pages.mjs` (`.nojekyll` + `404.html` SPA fallback), `scripts/check-pages.mjs` (static contract checks).
- `package.json` — `build:pages`, `test:pages`, `typecheck`, `preview:pages`.
- `.github/workflows/pages.yml` — CI: ci → lint/typecheck/test → build:pages → test:pages → upload/deploy Pages.
- `env.d.ts`, `.gitignore` (`/dist-pages/`), `tests/rendered-html.test.mjs` (subpath-safe manifest/SW assertions).

### Verification (real results)

| Command | Result |
|---|---|
| `npm run lint` | PASS (0 errors, 3 img warnings) |
| `npx tsc --noEmit` | PASS |
| `npm test` (worker build + 15 tests) | PASS 15/15 |
| `npm run build:pages` | PASS (dist-pages: index.html, assets, cards, 404.html, .nojekyll) |
| `npm run test:pages` | PASS 14/14 static checks — incl. **no `/api/rooms` in static runtime** |
| Local subpath serve (`vite preview`) | index/JS/manifest/sw.js/card image all HTTP 200 under `/Haikyuu-Vaboca/` |

### Known limitations / backlog

- Static JS bundle ~1.2 MB (gzip ~187 kB) because `cards.json` (385 cards) is inlined. Fine for v1; **lazy-load / code-split deferred to Phase 7** (matches its "avoid rendering 385 full-size cards / large JSON parse" task).
- `OnlineSetup` component still ships in the static bundle (unreachable UI, no `/api/rooms`); acceptable.
- Real Pages deploy not yet verified against the live URL — that is Phase 8 (workflow is in place and green locally).
- `.github/workflows` may already contain other workflows; only added `pages.yml`. Repo Pages source must be set to "GitHub Actions" (Phase 8).

### No gameplay behavior changed. Engine untouched.

### Next → Phase 2 (done below)

---

## PHASE 2 — Official Core Rules and State Machine — COMPLETE

### Approach

The existing engine (`lib/game-engine.ts`) already had the canonical command API
(`getLegalCommands`/`applyCommand`), a seeded xorshift RNG, `cardNo` rules
identity, null-stat/zero-stat handling, and `sanitizeMatchForPlayer`. So Phase 2
**proved** correctness with a simulation gate + invariants rather than rewriting —
and the gate immediately surfaced one real bug.

### Bug found and fixed (via the simulation gate)

**Card loss on counter-rally.** `playCharacterAction` did `state.court[action] = play`
without discarding the card it replaced. When a counter-rally's receive/toss/attack
overwrote the previous exchange's play, that spent card vanished from the game
(conservation dropped to 39). Fix: a superseded court play now returns to its
owner's discard. A card disappearing is invalid under any ruleset, so this is a
pure correctness fix (whether spent cards should *stack* is a Phase 3 question).

### Changed

- `lib/game-engine.ts` — discard superseded court plays (only gameplay change).
- `tests/invariants.mjs` — shared invariant checks (conservation, no dup uid, phase/status coupling, valid active player, finished⇒winner).
- `tests/simulation.test.mjs` — 1,000 seeded auto-played matches (5,000 via `test:sim`), invariants after every command, 20k-step loop cap, dead-end detection, reproducible seeds; plus a hidden-info leak test.
- `tests/rules-invariants.test.mjs` — 7 illegal-move / transition / conservation-regression tests.
- `package.json` — new tests added to the `test` gate; added `test:sim`.
- `docs/CORE_STATE_MACHINE.md` — phase table, mermaid transition diagram, invariants, determinism, and the negative-power / stacking decisions carried to Phase 3.

### Verification (real results)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS (0 errors) |
| `npm test` | PASS 24/24 (incl. 1,000-match simulation gate) |
| `npm run test:sim` (5,000 matches) | PASS — steps min 7 / avg ~56 / max 131, all finish, invariants intact |
| `npm run build:pages` + `npm run test:pages` | PASS 14/14 (engine fix ships cleanly to static build) |

### Draft PR #1

No core fixes needed porting — the bug found here was original to `main` and
fixed directly. No Social code touched.

### Known limitations / backlog for Phase 3

- Power clamped at ≥ 0; revisit "negative power not clamped" only with official-rules evidence.
- Superseded plays discarded (not stacked) — reconsider under the effect/"Guts" engine.
- Effect vocabulary is minimal (draw/discard/recover/modifyPower/sequence/conditional); keyword resolvers (Doshat, One Touch, Feint, Block Out, A Pass, Two/Back Attack) are Phase 3.
- AI heuristics untouched (Phase 4).

### Next

```text
Read Phase 3 and PHASE_STATUS. Build a typed effect resolver and generated support matrix. Verified Mode must contain no silent unsupported effects. Prefer a correct curated pool over guessed coverage. Test, commit, stop.
```

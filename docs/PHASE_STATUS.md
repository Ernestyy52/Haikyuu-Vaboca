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

### Next → Phase 3 (done below)

---

## PHASE 3 — Effect Engine and Verified Card Pool — COMPLETE

### Honest finding (drove every decision)

Of 385 cards: **129 vanilla** (no ability), **43** with an `effectSpec`, **213**
with ability text but no spec. Guts (ガッツ) appears **331×** — a pervasive,
unmodeled resource system — and the 43 specs are **approximations** (e.g.
`HV-D01-011` drops its "if receive ≤4, +more" clause and Guts gate). No reliable
rules exist in-repo for Guts or the named keywords, so implementing them would be
guessing. Per the phase mandate (*correctness > coverage, don't guess*), only the
129 provably-correct vanilla cards are Verified.

### Verified Mode guarantee

The Verified Card Pool = the 129 pure-stat characters. **A Verified deck triggers
zero effect resolution**, so no silent/partial/approximate effect can ever alter a
Verified match. Everything else stays playable in Sandbox.

### Changed

- `lib/game-engine.ts` — typed effect vocabulary (`SUPPORTED_EFFECT_OPS` / `PLANNED_EFFECT_OPS`); `getCardSupport`, `VERIFIED_CARD_POOL`, `isCardVerified`; `cardHasEffectText`/`cardHasEffectSpec`; `validateDeck(..., { verified })` rejecting unverified cards. Extended `CardDefinition` with source-text fields.
- `scripts/build-support-matrix.mjs` → `docs/CARD_SUPPORT_MATRIX.json` (per-card verified status + reason; `npm run matrix`).
- `lib/starter-decks.ts` — 6 Verified starter decks with guaranteed action coverage (All Court / Serve Pressure / Receive Wall / Attack Rush / Block Fortress / Toss Control).
- `tests/effects.test.mjs` (10 resolver unit + integration tests), `tests/verified-pool.test.mjs` (pool integrity, verified-deck validation, matrix sync, starter validity + 36-matchup playability).
- `docs/EFFECT_ENGINE_REPORT.md` — verified counts, unsupported reasons, backlog.
- `package.json` (tests + `matrix`), `tsconfig.json` (`allowImportingTsExtensions`).

### Verification (real results)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS (0 errors) |
| `npm test` | PASS **40/40** (incl. 1,000-match sim, all resolvers, 36 starter matchups) |
| `npm run matrix` | 129/385 verified — vanilla 129, partial-spec 43, guts 93, unmodeled 120 |
| `build:pages` + `test:pages` | PASS 14/14 |

### Release-rule status

- Verified Mode has no unsupported/no-op effects ✅ (zero effects run)
- All starter decks playable to completion ✅ (proven)
- Cards outside the pool are flagged (`isCardVerified`, matrix) and rejected from Verified decks ✅
- Sandbox separation: data layer ready; **UI badges + sandbox toggle are Phase 5/6** (deck builder not yet wired).

### Known limitations / backlog

- Guts system, conditional/threshold clauses, and named keyword resolvers (Doshat/One Touch/etc.) all await official rules evidence — intentionally not implemented.
- 256 cards remain Sandbox-only until then.
- UI surfacing of verified/sandbox is Phase 5/6.

### Next → Phase 4 (done below)

---

## PHASE 4 — AI, Save/Resume and Complete Match Loop — COMPLETE

### Approach

`chooseAiCommand` (rookie/pro/champion) already used the legal command API. Phase 4
**proved** its correctness (legality, no cheating, completion) and built the
missing loop: versioned save/resume, rematch, and a full result screen.

### Mulligan note

The current ruleset/engine has **no mulligan step** (`createMatch` draws 6, no
redraw phase). Inventing one would be guessing rules, so AI-mulligan is N/A. The
AI *does* choose every decision the engine actually exposes: defense route,
multiple blockers (via block plays + finishBlock), effect targets/choices
(`resolveChoice`), and event timing (modeled-event preference).

### Changed

- `lib/save-state.ts` — versioned schema (profile/deck/settings/match), `serializeMatch`/`deserializeMatch` with ruleset+catalog+schema guards and a forward-migration scaffold; settings with defaults/clamping. Pure + unit-tested.
- `app/page.tsx` — persist the current AI match; resume a compatible save on load (incompatible → clear + toast); `matchConfig` state; `rematch()` re-creates with same decks and no reload; loads settings.
- `app/components/MatchScreen.tsx` — result screen now shows Lost/Set history, recent rally events, and Rematch / Change Deck / Home actions.
- `app/styles/match.css` — styles for the richer result screen.
- `tests/ai.test.mjs` — AI legality for all difficulties; **no hidden-information cheating** (scrambling opponent hidden zones never changes the AI's move); every starter deck finishes vs every difficulty.
- `tests/save-state.test.mjs` — mid-match round-trip stays playable, ruleset/schema/corrupt guards, settings defaults.

### Verification (real results)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS (0 errors) |
| `npm test` | PASS **49/49** |
| AI stress | every starter deck finishes vs rookie/pro/champion, invariants intact |
| Hidden-info test | AI move is identical when opponent hidden hand/deck/set cards are scrambled |
| Save/resume | mid-match state round-trips and plays to completion; ruleset/schema/corrupt → incompatible |
| `build:pages` + `test:pages` | PASS 14/14; static bundle serves (200) with save-state compiled in |

### Acceptance status

- starter deck vs every AI level plays to finish ✅ (headless)
- save/reload/resume mid key phases ✅ (storage layer tested; UI wired)
- rematch without reload ✅ (state-based `rematch()`)
- no hidden-info cheating ✅ (test)

### Known limitations

- Interactive resume/rematch UI verified via build + storage/AI tests, not yet a browser click-through (Phase 7 Playwright). Manual smoke recommended.
- Settings persist (schema + defaults) but the Settings **screen/audio** UI is Phase 5.
- AI difficulty tiers differ in policy but are not yet win-rate tuned (Phase 6 balance).

### Next → Phase 5 (done below)

---

## PHASE 5 — UX, Tutorial, Mobile, Game Feel — COMPLETE

### Changed

- `lib/view-model.ts` + `tests/view-model.test.mjs` — derived, presentation-only match summary (Thai phase label, turn owner, coaching instruction, offense/defense read from `pending`). UI formats this; it never recomputes rules.
- Tutorial — `startTutorial()` runs a real match vs a gentle Rookie AI on verified starter decks with a coach banner (reuses the engine + match UI, no duplicated rules). Reachable from nav.
- `app/components/SettingsScreen.tsx` — sound toggle, volume, reduce-motion toggle, player rename, and the fan-made **non-commercial disclaimer + credits**.
- `app/components/CollectionScreen.tsx` — browse all 385 cards with search + Verified/Sandbox badges (Verified pool surfaced in the UI).
- `app/components/MatchScreen.tsx` — coach/info strip (view-model), offense/defense numbers, expandable match log; result screen already enriched in Phase 4.
- `app/components/Shell.tsx` — nav entries for Tutorial / Collection / Settings (desktop + mobile).
- `app/page.tsx` — settings load/persist, `updateSettings`, tutorial launch, reduced-motion attribute on the shell, new screen routes.
- CSS — reduced-motion honoring the in-app toggle (OS `prefers-reduced-motion` already present), accessible toggle switch, coach/info strip, match log, settings + collection layouts.

### Verification (real results)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS (0 errors; 4 `<img>` advisories) |
| `npm test` | PASS **51/51** |
| `build:pages` + `test:pages` | PASS 14/14; static bundle serves 200 with tutorial/settings/collection compiled in |

### Acceptance status

- Interactive Tutorial plays a full match to completion ✅ (real engine + coach; same completion guarantee as starter decks)
- UI reads a derived view model, does not recompute rules ✅ (`describeMatch`, tested)
- Reduced motion ✅ (OS media query + in-app toggle)
- Accessibility: `:focus-visible`, 44px targets, ARIA switches/labels, non-color Verified/Sandbox badges ✅ (base CSS already had focus + 44px)
- Mobile responsive: existing responsive layout retained; new screens use fluid grids/max-widths ✅

### Known limitations

- Card zoom + per-card effect/timing popover in-match is minimal (Collection shows details; deck builder detail is Phase 6). 
- Audio: settings + volume/mute plumbing exist, but no sound assets are bundled (avoids licensing); actual SFX deferred (would be self-generated WebAudio) — the toggle is honest about controlling future sound.
- Lighthouse/performance budget not yet recorded — Phase 7.
- Visual click-through not automated yet — Phase 7 Playwright.

### Next → Phase 6 (done below)

---

## PHASE 6 — Deck Builder, Content and Balance Validation — COMPLETE

### Changed

- `lib/deck-analysis.ts` (+tests) — pure `analyzeDeck`: size/event/verified counts, per-action coverage, forced-Lost risk, core vs Verified validity, Thai issues. Reads engine rules, never re-implements them.
- `lib/deck-io.ts` (+tests) — `exportDeck`/`importDeck` (schema `haikyu-card-arena-deck` v1); import is strict (unknown card / wrong size / event limit / unverified-in-Verified all rejected with a reason).
- `app/components/DeckBuilder.tsx` — **Verified⇄Sandbox mode toggle**, realtime diagnostics (action coverage + forced-Lost risk + Verified count), starter-deck loader, import (file) / export (download+clipboard), "เฉพาะ Verified" filter, and per-card Verified/Sandbox badges; adding an unverified card in Verified mode is blocked with guidance.
- `app/components/CollectionCard.tsx` — Verified/Sandbox badge + add-blocking.
- `scripts/build-balance-report.mjs` → `docs/BALANCE_REPORT.md` — seeded AI-vs-AI round-robin win rates (`npm run balance`).
- `tests/balance.test.mjs` — deterministic 40-games-per-pair round-robin: **no matchup is a certainty (0%/100%)** and no deck is dominant/hopeless (overall 15–85%).

### Balance result (40 games/pair, AI Pro both sides)

Overall win rates: Block Fortress 65% · Receive Wall 62% · Attack Rush 51% ·
All Court 50% · Serve Pressure 37% · Toss Control 36%. Head-to-head range
20–85%, no certain matchup. Official rules were **not** touched; only the starter
list is in scope for balance.

### Verification (real results)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS (0 errors) |
| `npm test` | PASS **57/57** |
| `npm run balance` | 6-deck report, all win rates 36–65% |
| `build:pages` + `test:pages` | PASS 14/14 |

### Acceptance status

- Deck builder works on mobile ✅ (existing responsive layout + mobile deck bar)
- Invalid deck cannot start a Verified Match ✅ (play gated on `verifiedValid`; import/add blocked)
- All starter decks valid ✅ (Phase 3 test + analysis)
- No 100%/0% matchup without explanation ✅ (balance test + report)

### Known limitations

- Filters cover name/number/type/verified/search; position/stat/timing filter chips are minimal (search matches those fields textually) — could be expanded, not required for acceptance.
- Curve/role summary is action-coverage + average power (sufficient for validity); richer role analytics deferred.

### Next → Phase 7 (done below)

---

## PHASE 7 — QA, Regression and Release Hardening — COMPLETE

### Changed

- `tests/asset-audit.test.mjs` — every `card.file` resolves case-exact, no orphan/dup images, each image ≤ 500 KB, no `dangerouslySetInnerHTML`.
- `tests/integration.test.mjs` — full flows: deck-build→verified match→result (setHistory populated); export→import→play; save→resume→finish.
- `app/components/ErrorBoundary.tsx` — catches runtime errors with a recovery screen (reload, or reset saves + reload); wraps the whole app (`Home` → `ErrorBoundary` → `App`).
- Image `onError` fallbacks (MatchCard, Collection) so a missing image never breaks layout.
- `CollectionScreen` — pagination (60/page + load-more) so 385 cards never render at once.
- `docs/RELEASE_CHECKLIST.md`, `docs/KNOWN_LIMITATIONS.md`.
- `app/styles/base.css` — bottom-nav fixed to 5 columns (Tutorial/Collection added), error-boundary styles.
- `package.json` — asset-audit + integration added to the gate; `balance` script.

### Verification (real results)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS (0 errors) |
| `npm test` | PASS **64/64** |
| `npm run test:sim` | PASS — **5,000 matches finish**, invariants intact |
| `build:pages` + `test:pages` | PASS 14/14 |

### Acceptance status

- Unit + integration + storage-migration + asset + security gates ✅
- 5,000-match final simulation ✅
- Performance: lazy-load + pagination; catalog parsed once; sizes audited ✅
- Error boundary / corrupted-save recovery / missing-image fallback ✅
- Security: no secrets in client, no unsafe HTML, imported decks schema-validated ✅

### Honest note on browser testing

Playwright is **not** wired into this environment and **no automated visual/DOM
test was executed here** — only HTTP-level checks (`vite preview`: index/JS/CSS/
manifest/sw/card images all 200 under the subpath). A **manual smoke checklist**
is in `RELEASE_CHECKLIST.md`; CI can add Playwright later. No visual test is
claimed as passed.

### Next → Phase 8 (done below)

---

## PHASE 8 — GitHub Pages Production Release — LOCAL PREP COMPLETE (deploy pending user)

### Changed

- `README.md` — full project README: play link, features, controls, local setup, build/test, Verified Mode, deployment, disclaimer, future-online note (replaced the vinext boilerplate).
- `docs/PR_BODY.md` — ready-to-use PR description (summary, test evidence, known limitations, deploy steps).

### Verified locally

- GitHub Actions workflow (`.github/workflows/pages.yml`) has correct permissions (`pages: write`, `id-token: write`), `concurrency`, and the full gate before upload/deploy. ✅
- Static artifact scan: **no `/api`, no server/D1/secret refs** in `dist-pages` (also enforced by `test:pages`). ✅
- Remote is `origin` → `Ernestyy52/Haikyuu-Vaboca`.

### Requires the user (outward-facing — intentionally NOT done by me)

Per the plan (merge only on user command) and because these are outward actions,
I stopped short of pushing/opening/merging/deploying. Exact steps:

```bash
# 1) push the feature branch
git push -u origin feature/core-game-v1-pages
# 2) open the PR (body ready in docs/PR_BODY.md)
gh pr create --base main --head feature/core-game-v1-pages \
  --title "Core game v1 — static GitHub Pages edition" --body-file docs/PR_BODY.md
# 3) in GitHub: Settings → Pages → Source: GitHub Actions
# 4) after review, merge to main (this triggers the deploy)
# 5) tag the release
git tag v1.0.0-pages && git push origin v1.0.0-pages
```

### Live-URL verification (blocked until deployed)

Cannot verify `https://ernestyy52.github.io/Haikyuu-Vaboca/` (HTTP 200, CSS/JS/
cards, Home/Tutorial/Deck/Match, deep-link refresh, PWA) until the deploy runs.
Use the manual smoke checklist in `docs/RELEASE_CHECKLIST.md` after deploy.

### Next → Phase 9 (done below)

---

## PHASE 9 — Future Online Architecture (documentation only) — COMPLETE

### Changed

- `docs/FUTURE_ONLINE_ARCHITECTURE.md` — the single allowed deliverable. Covers: Pages = client hosting only, external authoritative backend, identity/profile/deck ownership, presence, map zones, 8-bit avatar state, movement snapshots + interpolation, collision authority, nearby interaction, friend/challenge lifecycle, authoritative match room, reconnect/resume, anti-cheat, moderation/rate limits, migration path from the D1 room API, what to reuse vs rewrite from Draft PR #1, and phased backend choices with cost tradeoffs.

### Forbidden actions — none taken

No Draft PR #1 merge, no SocialLobby route, no Supabase/credentials, no realtime
networking, no change to the v1 release. Documentation only.

### Verification

No code changed; the full gate from Phase 7/8 remains valid (lint 0 · tsc clean ·
`npm test` 64/64 · `test:sim` 5,000 · `test:pages` 14/14).

---

## ALL PHASES 0–9 COMPLETE

Remaining outward actions are the user's (Phase 8): `git push` the feature branch,
open the PR (`docs/PR_BODY.md`), set Pages source to GitHub Actions, merge to
`main`, tag `v1.0.0-pages`, then run the manual smoke checklist against the live
URL. Everything else — the complete, tested, static single-player game — is done
on `feature/core-game-v1-pages`.

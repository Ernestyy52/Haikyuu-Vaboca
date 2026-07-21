# HAIKYU CARD ARENA — Vaboca (fan-made)

A mobile-first volleyball **card game** you play against an AI, running as a 100%
static site on GitHub Pages. Build a deck, pick an opponent, and play a full BREAK
rally match — no server, no login, works offline as a PWA.

> ▶ **Play:** https://ernestyy52.github.io/Haikyuu-Vaboca/
> _(published from `main` via GitHub Actions once Pages is enabled — see Deployment)_

Fan-made, non-commercial, educational prototype. Not affiliated with or endorsed
by any rights holder. See [Disclaimer](#disclaimer).

## Features

- **Full single-player match loop** — Home → Deck Builder → AI Match → Result → Rematch, with no dead-ends.
- **Interactive Tutorial** — a real guided match against a gentle AI with a coach banner.
- **Deterministic, seeded rules engine** — the engine is the single source of truth; the UI never recomputes rules. Proven by a 5,000-match simulation gate with card-conservation and no-dead-end invariants.
- **Verified Mode** — decks use only cards whose behavior is fully modeled, so no effect is ever silently wrong. Everything else is playable in **Sandbox** (clearly badged).
- **3 AI tiers** (Rookie / Pro / Champion) using the same legal-command API as the player, with a proven no-hidden-information guarantee.
- **Deck Builder** — realtime diagnostics (action coverage, forced-Lost risk), 6 verified starter decks, import/export JSON, search + filters.
- **Save / resume / rematch** — versioned local storage with ruleset/catalog guards.
- **PWA** — installable, offline app shell, subpath-safe under `/Haikyuu-Vaboca/`.
- **Accessible & responsive** — 320px→desktop, keyboard focus, reduced-motion, Thai-first UI.

## Controls

- Tap a highlighted card to play it into the current phase (serve / receive / toss / attack / block).
- On defense, choose **Receive** (draw + counter) or **Block** (stack blockers, then confirm).
- The match info strip shows the current phase, offense/defense power, and a coaching hint; expand the match log to review the rally.

## Local setup

```bash
npm ci
npm run dev            # local dev (vinext)
```

## Build & test

```bash
npm run lint           # eslint (0 errors)
npx tsc --noEmit       # typecheck
npm test               # build + 64 tests incl. a 1,000-match simulation
npm run test:sim       # 5,000-match final simulation gate
npm run build:pages    # static GitHub Pages artifact -> dist-pages/
npm run test:pages     # static-contract checks (subpath, no /api, versioned SW)
npm run preview:pages  # serve dist-pages locally under /Haikyuu-Vaboca/
```

Generated reports: `npm run matrix` (card support), `npm run balance` (starter win rates).

## Verified Mode vs Sandbox

The catalog has 385 cards. Only the **129 pure-stat cards** are Verified — they
play entirely by the core rules, so a Verified deck triggers **zero effect
resolution** and can never diverge from the rules. The remaining 256 cards carry
ability text (mostly the unmodeled **Guts** system) and are **Sandbox-only** with
a badge. This is a deliberate correctness-over-coverage choice; details in
[`docs/EFFECT_ENGINE_REPORT.md`](docs/EFFECT_ENGINE_REPORT.md).

## Deployment (GitHub Pages)

Deploy is automated by [`.github/workflows/pages.yml`](.github/workflows/pages.yml):
lint → typecheck → test → `build:pages` → `test:pages` → upload → deploy.

One-time repo setup: **Settings → Pages → Build and deployment → Source: GitHub
Actions**. Then every push to `main` publishes the site. The artifact contains no
server code, `/api`, or secrets (enforced by `test:pages`).

## Documentation

- [`docs/PHASE_STATUS.md`](docs/PHASE_STATUS.md) — build history and per-phase status
- [`docs/CORE_STATE_MACHINE.md`](docs/CORE_STATE_MACHINE.md) — rules & state machine
- [`docs/EFFECT_ENGINE_REPORT.md`](docs/EFFECT_ENGINE_REPORT.md) — verified pool & effects
- [`docs/BALANCE_REPORT.md`](docs/BALANCE_REPORT.md) — starter-deck balance
- [`docs/RELEASE_CHECKLIST.md`](docs/RELEASE_CHECKLIST.md) · [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md)

## Future online (not in v1)

Online lobby / 8-bit avatars / PvP are **not** implemented in v1 and appear as
"Online mode — coming later". The forward-looking architecture is documented (only)
in [`docs/FUTURE_ONLINE_ARCHITECTURE.md`](docs/FUTURE_ONLINE_ARCHITECTURE.md).

## Disclaimer

This is a fan-made, non-commercial, educational prototype. All original
intellectual property — including characters, artwork, and the official card game
— belongs to its respective rights holders. This project is not affiliated with,
sponsored by, or endorsed by any of them, and is not for sale.

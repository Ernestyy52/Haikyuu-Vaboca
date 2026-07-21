# CORE_GAME_V1_SCOPE — Static GitHub Pages Release

Definition of **complete v1**: the core single-player card game has no dead-ends,
ships with verified decks, AI can finish every match, UX is understandable,
Pages deploy succeeds, and cards the engine does not support are never silently
used in Verified Mode.

Play URL target: `https://ernestyy52.github.io/Haikyuu-Vaboca/`

## In scope (v1)

- 100% static web app on GitHub Pages project subpath `/Haikyuu-Vaboca/`.
- Full local loop: Home → Deck Builder → Tutorial / AI Match → Result → replay, no dead-ends.
- Correct, deterministic, seeded core rules and state machine (engine is source of truth).
- Typed effect engine with a **Verified Card Pool**; unsupported effects are flagged, never silently applied in Verified Mode.
- AI (Rookie / Pro / Champion) using the same legal-command API as the player; no hidden-info cheating.
- Save / resume / rematch via browser storage with schema version + migration.
- Interactive Tutorial, responsive + accessible UI (320px → desktop), Thai-first UI copy, PWA install/offline shell.
- Deck builder with realtime validation, diagnostics, import/export, verified/sandbox separation.
- Fan-made educational / non-commercial disclaimer + credits.
- GitHub Actions build + deploy of the static artifact; release tag `v1.0.0-pages`.

## Explicitly out of scope (v1) — backlog only

- Social Lobby, 8-bit avatars, map zones, realtime presence.
- Friends / challenges / PvP / online rooms.
- Any server runtime: `/api`, D1, Cloudflare Worker, Supabase, secrets.
- Merging or cherry-picking Draft PR #1 as a whole.

Online room code (`app/api/rooms`, `worker`, `db`, `drizzle`) stays in-repo as
reference but is **excluded from the Pages bundle** and surfaced only as
"Online mode — Coming later". Future online design is documented (docs only) in
Phase 9 `docs/FUTURE_ONLINE_ARCHITECTURE.md`.

## Release rules (from the master plan)

- Verified Mode contains no unsupported / no-op effects.
- Every starter deck is playable to completion vs every AI level.
- Cards outside the verified pool carry a badge and cannot enter a Verified deck; Sandbox mode allows experimental cards with a clear warning.
- Correctness of Verified Mode outranks raw card-coverage count. Do not guess rules; record backlog instead of expanding scope.

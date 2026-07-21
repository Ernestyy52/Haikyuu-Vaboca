# PR: Core game v1 — static GitHub Pages edition

Branch `feature/core-game-v1-pages` → `main`.

Ships the complete single-player card game as a 100% static GitHub Pages app
(no server, no `/api`, no D1). The Cloudflare/online room code stays in-repo as
reference but is excluded from the static bundle.

## What's included (Phases 0–9)

- **Static Pages build** under `/Haikyuu-Vaboca/` (Vite SPA rendering the existing app); online stripped via a compile-time flag; subpath-safe manifest + service worker; GitHub Actions deploy.
- **Rules engine** proven by a 5,000-match seeded simulation with card-conservation / no-dead-end invariants. Fixed a real card-loss bug (superseded court plays now discarded).
- **Verified Card Pool** (129 pure-stat cards) + typed effect vocabulary + support matrix; correctness over coverage (Guts system intentionally not guessed).
- **AI** (Rookie/Pro/Champion) — legal-command only, proven no hidden-info cheating, finishes every starter matchup.
- **Save/resume/rematch**, versioned storage; **result screen** with Lost history.
- **Tutorial, Settings/About (disclaimer), Collection**, derived view model, reduced-motion, a11y.
- **Deck builder** — Verified/Sandbox, diagnostics, import/export, balance report (no certain matchup).
- **QA** — asset/security/integration tests, error boundary, release docs.

## Test evidence (run locally)

```
npm run lint         # 0 errors
npx tsc --noEmit     # clean
npm test             # 64/64 (incl. 1,000-match sim)
npm run test:sim     # 5,000 matches finish
npm run build:pages && npm run test:pages   # 14/14 static checks
```

## Known limitations

See `docs/KNOWN_LIMITATIONS.md`. Highlights: 256 cards are Sandbox-only (Guts
unmodeled — no rules evidence); no bundled audio; browser automation not run
(manual smoke checklist in `docs/RELEASE_CHECKLIST.md`); no Social/PvP (design
only, Phase 9).

## Deploy

Set **Settings → Pages → Source: GitHub Actions**, then merge to `main`. Do not
merge without explicit approval.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

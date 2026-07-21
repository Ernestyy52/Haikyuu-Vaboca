# RELEASE_CHECKLIST — Haikyuu Vaboca (GitHub Pages v1)

## Automated gate (must all pass before release)

```bash
npm ci
npm run lint          # 0 errors
npx tsc --noEmit      # clean
npm test              # 64 tests incl. 1,000-match sim
npm run test:sim      # 5,000-match final simulation gate
npm run build:pages   # static artifact -> dist-pages/
npm run test:pages    # 14 static-contract checks
npm run matrix        # regenerate CARD_SUPPORT_MATRIX (should be in sync)
npm run balance       # regenerate BALANCE_REPORT
```

Last local run: lint 0 errors · tsc clean · `npm test` 64/64 · `test:sim` 5,000
matches finish · `test:pages` 14/14 · artifact serves under `/Haikyuu-Vaboca/`.

## Coverage map (what the automated suite proves)

| Area | Test(s) |
|---|---|
| Engine rules / transitions | `game-engine`, `rules-invariants` |
| Effect resolvers + unknown-op safety | `effects` |
| Verified pool + deck validation + matrix sync | `verified-pool` |
| AI legality + no hidden-info cheating + completion | `ai` |
| Save/resume schema + migration guards | `save-state` |
| Derived view model | `view-model` |
| Deck analysis + import/export | `deck-builder` |
| Balance (no certain matchup) | `balance` |
| Assets exist / size budget / no unsafe HTML | `asset-audit` |
| Full flows (build→match→result, import→play, save→resume) | `integration` |
| No dead-ends / conservation, 1k–5k matches | `simulation` |
| Static subpath contract, no /api, versioned SW | `test:pages` |

## Manual smoke checklist (browser)

> Browser automation (Playwright) is **not** wired into this environment, and no
> automated visual/DOM test was executed here — only HTTP-level checks via
> `vite preview` (index/JS/CSS/manifest/sw/card images all 200 under the
> subpath). Run this checklist by hand (or add Playwright in CI) before tagging.

Serve locally: `npm run build:pages && npm run preview:pages` then open the
printed `/Haikyuu-Vaboca/` URL.

- [ ] Home loads; nav shows Home / Tutorial / Collection / Deck / Settings.
- [ ] Tutorial plays a full match with the coach banner; result screen appears.
- [ ] Deck Builder: Verified toggle blocks unverified cards; diagnostics update; starter load; export downloads JSON; import rejects a bad file with a reason.
- [ ] AI Match: start from a starter deck vs each difficulty; match reaches a winner; Rematch / Change Deck / Home work without reload.
- [ ] Reload mid-match resumes; changing ruleset/catalog would show the incompatible toast (dev-only).
- [ ] Settings: sound/volume/reduce-motion persist across reload; reduce-motion visibly stops animations.
- [ ] Mobile 320px: no horizontal overflow; bottom nav (5 items) fits; tap targets ~44px.
- [ ] Keyboard: Tab reaches controls with a visible focus ring.
- [ ] Offline: after first load, reload with network off still shows the app shell (service worker).
- [ ] Deep-link refresh (e.g. `/Haikyuu-Vaboca/?screen=decks`) does not 404.

## Performance notes

- Collection + Deck Builder paginate (60/page) and lazy-load images; the 385 card
  images (~37 MB total, each < 260 KB) are never all rendered at once.
- `cards.json` is parsed once at module load, not per render.
- Static JS ~1.2 MB (gzip ~187 KB) — acceptable for v1; code-splitting the catalog
  is a post-v1 optimization (see KNOWN_LIMITATIONS).
- Lighthouse not run in this environment; record scores when available.

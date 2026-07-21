# KNOWN_LIMITATIONS — Haikyuu Vaboca v1

Honest list of what v1 does and does not do. None of these block the core
single-player experience.

## Rules / cards

- **Verified Mode = 129 pure-stat cards.** The other 256 cards carry effect text
  the engine does not fully model and are **Sandbox-only** (badged). This is a
  correctness decision, not an oversight — see `EFFECT_ENGINE_REPORT.md`.
- **Guts (ガッツ) is unmodeled** (331 text mentions). It underlies most unverified
  cards and the 43 partial `effectSpec`s. No official rules for it exist in-repo,
  so it was not implemented (guessing was explicitly avoided).
- Named keywords (Doshat, One Touch, Feint, Block Out, A Pass, Two/Back Attack)
  are not resolved; they layer on Guts.
- **Power is clamped at ≥ 0.** Retained as an explicit decision pending official
  rules evidence for negative power.
- **No mulligan step** exists in the current ruleset.

## AI

- Three tiers (Rookie/Pro/Champion) differ in policy and are proven to finish
  every starter matchup with no hidden-information cheating, but they are **not
  win-rate tuned** to specific targets.

## UI / platform

- **Sound**: self-generated Web Audio SFX (no bundled assets → no licensing) for
  card play / serve / win / lose, gated by the sound + volume settings. Minimal
  by design; richer audio is future work.
- **In-match card zoom / per-card effect popover** is minimal; full card details
  live in the Collection.
- **Online / Social / PvP** is intentionally out of scope for v1 and shown as
  "Online mode — coming later". Design only in `FUTURE_ONLINE_ARCHITECTURE.md`.
- **Browser automation (Playwright) not executed** in this environment; release
  relies on the automated headless suite + a manual smoke checklist.
- **Lighthouse / performance budget** not measured here; static JS is ~1.2 MB
  (gzip ~187 KB) with the catalog inlined — code-splitting is a post-v1 task.

## Data

- Card art and names are fan-sourced for a non-commercial educational prototype;
  see the in-app disclaimer. Not affiliated with or endorsed by any rights holder.

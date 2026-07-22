# KNOWN_LIMITATIONS — Haikyuu Vaboca

Honest list of what the game does and does not do. None of these block the core
single-player experience.

> **Official-rules rebuild in progress.** The engine is being migrated to match
> 総合ルール v1.05 ([`reference/rules_general_v1.05.pdf`](reference/rules_general_v1.05.pdf)).
> See [`OFFICIAL_RULE_GAP_REPORT.md`](OFFICIAL_RULE_GAP_REPORT.md) for the full
> per-system gap table and [`RULE_DECISIONS.md`](RULE_DECISIONS.md) for sourced
> decisions. The items below track what is not yet migrated.

## Rules / cards

- **✅ Official Card-Name entrance restriction (§1-4-5-4-1) is implemented** —
  Toss≠Receive name, Attack≠Toss name, no duplicate names in Block (keyed on
  Card Name via the catalog, with tests proving it fires).
- **Turn/phase model not yet migrated.** The engine still uses a collapsed
  `defense` phase; official Start/End/Interval phases (§5-2, §5-6, §5-12, §5-3)
  are pending. Tracked in the gap report (rows Start/End/Interval).
- **✅ Guts (ガッツ) stacks implemented (§8-3-1-1).** A Character placed on a
  Character becomes Guts beneath it (`CourtPlay.guts`), conserved and discarded
  with its Character when the court clears. **Still pending:** Guts-cost *payment*
  by card effects (§1-4-8) and effects that read/move Guts — the stack exists,
  the effect vocabulary to spend it does not.
- **Set Area is still a counter**, not a real zone; win condition keys on a loss
  counter rather than "Lost while Set Area = 0" (§0-1-3-1-1). Migration pending.
- **Named keywords** (Doshat, One Touch, Feint, Block Out, A Pass, Two/Back
  Attack) are specified (§9, summarized in the gap report) but not yet resolved;
  they layer on the Guts system.
- **Power clamp `≥ 0`** is retained for now but flagged for removal — §5-17/§5-18
  show no floor and §5-15-3 compares directly. Pending Q&A confirmation (D-8).
- **Verified Mode = pure-stat cards only;** cards with unmodeled effects stay
  Sandbox-only (badged). No silent approximations — see `EFFECT_ENGINE_REPORT.md`.
- **✅ Serve / block-return may NOT be blocked (§5-6-2)** — resolved from the
  official Thai rules v1.00: Block is legal only against an incoming Attack.
  Enforced via `ballOrigin` across engine, AI, and UI.
- **Open question (do NOT guess — pending Official Q&A):** deck-exhaustion /
  hand > 6 handling (D-11) — not specified in the rules text read so far.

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

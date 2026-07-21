# EFFECT_ENGINE_REPORT — Verified Card Pool (Phase 3)

Generated data: `docs/CARD_SUPPORT_MATRIX.json` (rebuild with `npm run matrix`).
Ruleset `break-official-2026-07-15.2`.

## Verified Mode guarantee

**A Verified deck triggers zero effect resolution.** The Verified Card Pool is
exactly the 129 pure-stat characters with no ability text and no `effectSpec`.
They play entirely by the core state machine, so there is no path for a silent,
partial, or approximate effect to alter a Verified match. This is the strongest
form of the phase's contract: correctness over coverage.

## Support summary (385 cards)

| Reason | Count | Verified | Meaning |
|---|---:|:---:|---|
| `vanilla-core-rules` | 129 | ✅ | Pure stats, no ability — fully correct under core rules. |
| `partial-effect-spec` | 43 | ❌ | Has an `effectSpec`, but it approximates the official text (drops Guts payment / conditional clauses). |
| `guts-required` | 93 | ❌ | Ability needs the unmodeled Guts (ガッツ) resource/payment system. |
| `unmodeled-effect-text` | 120 | ❌ | Ability text describes an effect the engine does not resolve. |

Why the 43 `effectSpec` cards are **not** Verified: e.g. `HV-D01-011`'s text is
"draw 1, +1 receive; **if that receive ≤ 4, +receive again**" but the spec models
only "draw 1, +1 receive" — it drops the conditional. Many specs also ignore a
"pay N Guts to use" gate. Applying an unconditional approximation in Verified Mode
would be a silent rules divergence, which the phase forbids. They remain playable
in **Sandbox** mode.

## Typed effect vocabulary

**Resolved today** (`SUPPORTED_EFFECT_OPS`, via `applyEffectQueue`): `sequence`,
`draw`, `modifyPower`/`addPower`/`bonus`, `discard` (random or player choice),
`recover`/`returnFromDiscard`/`movecard(discard→hand)`, plus a `condition`
predicate (`behind`). Unknown ops resolve as a **logged safe no-op** and can never
run in Verified Mode. Each resolved op has a unit test in `tests/effects.test.mjs`.

**Reserved but not resolved** (`PLANNED_EFFECT_OPS`): `reveal`, `search`,
`reorder`, `chooseTarget`, `delayed`, `passive`, `replacement`, `guts`, `payGuts`,
`courtManipulation`. Cards needing these are unverified by construction.

## Starter decks

Six Verified starter decks (`lib/starter-decks.ts`), all built from the pool with
guaranteed coverage of every action (serve/receive/toss/attack/block) so none can
dead-end: **All Court, Serve Pressure, Receive Wall, Attack Rush, Block Fortress,
Toss Control**. Tests prove each is Verified-valid and that all 36 head-to-head
matchups finish with invariants intact.

## Backlog (biggest first)

1. **Guts (ガッツ) resource system** — 331 text mentions; gates ~93 cards directly and underlies the 43 partial specs. Needs official rules for how Guts are generated, held, and paid before any of these can be verified. **Do not guess.**
2. **Conditional/threshold clauses** — "if power ≤ N", area conditions — required to make the 43 partial specs faithful.
3. **Named keywords** (rare, all Guts-layered): Doshat ×10, One Touch ×8, Back Attack ×3, Feint / Block Out / A Pass / Two Attack ×1 each. Deferred until the Guts base exists; implementing them now would be guessing.
4. **UI surfacing (Phase 5/6):** Collection shows all cards; deck builder must badge unverified cards and separate Verified vs Sandbox. The data layer (`isCardVerified`, `VERIFIED_CARD_POOL`, `validateDeck({verified})`, `STARTER_DECKS`) is ready; the UI is not wired yet.

Coverage will grow only when rules evidence lands in the repo. Until then, Verified
Mode stays provably correct and everything else lives in Sandbox with a clear badge.

# CORE_STATE_MACHINE — BREAK Rally Engine

Derived from `lib/game-engine.ts` (ruleset `break-official-2026-07-15.2`). The
engine is the single source of truth: `getLegalCommands` enumerates every legal
move and `applyCommand` is the only mutator. UI/AI must never recompute rules.

## Phases

`GamePhase = serve | defense | draw | receive | toss | attack | block | finished`

| Phase | Active player | Legal commands |
|---|---|---|
| `serve` | server | play a CHARACTER as serve (action) / all-dash CHARACTER or Event into Event Area / `lost` |
| `defense` | defender | `chooseDefense: receive` / `chooseDefense: block` / `lost` |
| `draw` | defender | `pass` (→ `receive`) — receive route draws 1 first |
| `receive` | defender | play a CHARACTER as receive / Event / `lost` |
| `toss` | current offense | play a CHARACTER as toss / Event / `lost` |
| `attack` | current offense | play a CHARACTER as attack / Event / `lost` |
| `block` | defender | play CHARACTER(s) as block (stackable) / `finishBlock` (≥1 blocker) / `lost` |
| `finished` | winner | — (match over) |

A `pendingChoice` (from a discard/recover effect) overrides the above: only the
choosing player is active and only `resolveChoice` is legal until resolved.

## Transitions

```mermaid
stateDiagram-v2
    [*] --> serve
    serve --> defense: serve played (offense = server)
    defense --> draw: chooseDefense receive
    defense --> block: chooseDefense block
    defense --> setLoss: lost / pass
    draw --> receive: pass (drew 1)
    receive --> toss: receive power >= offense
    receive --> setLoss: receive power < offense
    toss --> attack: toss played
    attack --> defense: attack played (offense switches, power = toss+attack)
    block --> defense: finishBlock, block >= offense (blocker becomes offense, power = counterOffenseBonus)
    block --> setLoss: finishBlock, block < offense
    setLoss --> serve: loser < 3 losses (winner serves next set)
    setLoss --> finished: loser reaches 3 losses
    finished --> [*]
```

`setLoss` is `resolveSetLoss()`: it discards all court + Event Area cards,
increments the loser's `lostSets`, and either ends the match (3rd loss) or starts
a new set — refilling both hands to 6 and returning one of the loser's two
face-down Set Cards to hand.

## Rules identity and stats

- **Rules identity is `cardNo`** (`rulesIdentity`); art variants share it. `cardId` is only the art/instance key.
- **`null`/missing stat = a dash = illegal** in that action; **numeric `0` is legal** (`getCharacterStat`). Verified by `hv-d01-001-dp` playing as toss with a stat of 0.
- Deck contract: exactly 40 cards, ≤ 8 Events (`validateDeck`).

## Determinism

- Single seeded xorshift RNG (`nextRandom`), state threaded through `rngState`. `createMatch({ seed })` fully determines shuffles, the serve coin-flip, and every later draw/recycle. Same seed + same commands ⇒ identical match.

## Hidden information

`sanitizeMatchForPlayer` clears both decks, both Set Card zones, the opponent's
hand, `rngState`, and any opponent pending-choice candidates — replacing them
with counts only. Proven by the simulation suite's leak test across a full match.

## Invariants (asserted every step in tests, see `tests/invariants.mjs`)

1. **Card conservation** — exactly 40 uids per owner (80 total) across all zones + court, every state.
2. **No duplicate uid** — each card lives in exactly one place.
3. **Valid phase / status coupling** — `finished ⇔ phase finished`; phase always in the legal set.
4. **Valid active player** — `p1`/`p2`; equals `pendingChoice.player` when a choice is pending.
5. **Finished ⇒ valid winner** backed by ≥ 3 opponent losses.

**Simulation gate** (`tests/simulation.test.mjs`): 1,000 seeded matches (5,000 in
`test:sim`) auto-played with legal-only moves, invariants checked after every
command, a 20,000-step loop cap, and no dead-ends. All pass.

## Decisions / backlog for later phases

- **Superseded court Characters become Guts** (§8-3-1-1, in `playCharacterAction`): when a play overwrites a court slot, the old Character is stacked as Guts beneath the new one (`CourtPlay.guts`, oldest first) rather than discarded. Guts are conserved (counted by `tests/invariants.mjs`) and go to discard with their Character when the court clears (`discardCourtPlay`). Guts-cost *payment* by card effects (§1-4-8) is not yet wired — the stack model exists, the effect vocabulary does not.
- **Power is clamped at ≥ 0** (`Math.max(0, …)` in `playCharacterAction`/`addPowerModifier`). Phase 2 flagged verifying that negatives are not clamped against the rules. No official-rules evidence for negative power exists in the repo yet, and defense comparisons use `>=`, so the clamp is retained as an explicit decision. **Revisit in Phase 3** with rules evidence before changing.
- Effect vocabulary (draw/discard/recover/modifyPower/sequence/conditional) is intentionally minimal here; the full typed effect engine + keyword resolvers are Phase 3.

// Simulation gate: play many seeded matches to completion with a legal-only
// auto-player, asserting engine invariants after every command. Proves the core
// state machine has no dead-ends, infinite loops, or invalid states.
//
// Match count is configurable: SIM_MATCHES=5000 npm run test:sim
import assert from "node:assert/strict";
import test from "node:test";

import {
  CARD_DEFINITIONS,
  applyCommand,
  createMatch,
  getCardKind,
  getLegalCommands,
  sanitizeMatchForPlayer,
} from "../lib/game-engine.ts";
import { assertInvariants } from "./invariants.mjs";

const MATCH_COUNT = Number(process.env.SIM_MATCHES ?? 1000);
const STEP_CAP = 20000;

// Deterministic RNG (mulberry32) so every reported failure is reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CHARACTER_IDS = Object.values(CARD_DEFINITIONS)
  .filter((card) => getCardKind(card) === "character")
  .map((card) => card.id);
const EVENT_IDS = Object.values(CARD_DEFINITIONS)
  .filter((card) => getCardKind(card) === "event")
  .map((card) => card.id);

// Build a legal 40-card deck (<=8 events) seeded by the match index, so the
// simulation covers varied matchups including event-heavy decks.
function sampleDeck(rng) {
  const eventCount = Math.floor(rng() * 9); // 0..8
  const ids = [];
  for (let i = 0; i < eventCount; i += 1) {
    ids.push(EVENT_IDS[Math.floor(rng() * EVENT_IDS.length)]);
  }
  while (ids.length < 40) {
    ids.push(CHARACTER_IDS[Math.floor(rng() * CHARACTER_IDS.length)]);
  }
  return ids;
}

function pickCommand(rng, command_list) {
  const choice = command_list.find((c) => c.type === "resolveChoice");
  if (choice) {
    return {
      ...choice,
      cardUids: (choice.candidateUids ?? []).slice(0, choice.min ?? 0),
    };
  }
  // Prefer real plays over conceding so rallies actually develop; losses still
  // occur naturally via failed receives/blocks, ending matches.
  const nonLost = command_list.filter((c) => c.type !== "lost");
  const pool = nonLost.length > 0 && rng() < 0.97 ? nonLost : command_list;
  const cmd = pool[Math.floor(rng() * pool.length)];
  if (cmd.type === "playCard") {
    const modes = cmd.modes ?? [];
    const mode = modes.length > 0 ? modes[Math.floor(rng() * modes.length)] : undefined;
    return { type: "playCard", uid: cmd.uid, mode };
  }
  return cmd;
}

function runMatch(index) {
  const deckRng = mulberry32(0x9e3779b9 ^ index);
  const p1Deck = sampleDeck(deckRng);
  const p2Deck = sampleDeck(deckRng);
  const seed = (index * 2654435761) >>> 0;
  let state = createMatch(p1Deck, p2Deck, { seed, p1Name: "P1", p2Name: "P2" });
  assertInvariants(state, `seed=${seed} step=init`);

  const moveRng = mulberry32(seed ^ 0x51ed270b);
  let steps = 0;
  while (state.status === "playing") {
    if (steps > STEP_CAP) {
      throw new Error(`step cap exceeded (${STEP_CAP}) — possible loop; seed=${seed}`);
    }
    const actor = state.activePlayer;
    const commands = getLegalCommands(state, actor);
    if (commands.length === 0) {
      throw new Error(
        `dead-end: no legal commands for ${actor} at phase=${state.phase} seed=${seed} step=${steps}`,
      );
    }
    const command = pickCommand(moveRng, commands);
    state = applyCommand(state, actor, command);
    steps += 1;
    assertInvariants(state, `seed=${seed} step=${steps} cmd=${command.type}`);
  }
  return { seed, steps };
}

test(`${MATCH_COUNT} seeded matches all finish with invariants intact`, () => {
  const failures = [];
  let totalSteps = 0;
  let minSteps = Infinity;
  let maxSteps = 0;

  for (let index = 0; index < MATCH_COUNT; index += 1) {
    try {
      const { steps } = runMatch(index);
      totalSteps += steps;
      minSteps = Math.min(minSteps, steps);
      maxSteps = Math.max(maxSteps, steps);
    } catch (error) {
      failures.push(`match #${index}: ${error.message}`);
      if (failures.length >= 20) break; // cap noise
    }
  }

  if (failures.length > 0) {
    console.error(`\nSimulation failures (${failures.length}):`);
    for (const line of failures) console.error(`  - ${line}`);
  } else {
    console.log(
      `\nSimulation OK: ${MATCH_COUNT} matches, steps min=${minSteps} ` +
        `avg=${(totalSteps / MATCH_COUNT).toFixed(1)} max=${maxSteps}`,
    );
  }
  assert.equal(failures.length, 0, `${failures.length} simulated match(es) failed`);
});

test("sanitized view never leaks hidden opponent information", () => {
  const rng = mulberry32(12345);
  let state = createMatch(sampleDeck(rng), sampleDeck(rng), { seed: 777 });
  const moveRng = mulberry32(888);

  for (let step = 0; step < 400 && state.status === "playing"; step += 1) {
    for (const viewer of ["p1", "p2"]) {
      const opponent = viewer === "p1" ? "p2" : "p1";
      const view = sanitizeMatchForPlayer(state, viewer);
      assert.equal(view.players[opponent].hand.length, 0, "opponent hand must be hidden");
      assert.equal(view.players[opponent].deck.length, 0, "opponent deck must be hidden");
      assert.equal(view.players[viewer].deck.length, 0, "own deck order must be hidden");
      assert.equal(view.players[viewer].setCards.length, 0, "set card identities hidden");
      assert.equal(view.players[opponent].setCards.length, 0, "set card identities hidden");
      assert.equal(view.rngState, 0, "rng seed must not leak");
      // The viewer can always see their own hand count truthfully.
      assert.equal(view.players[viewer].hand.length, state.players[viewer].hand.length);
      if (view.pendingChoice && view.pendingChoice.player !== viewer) {
        assert.equal(view.pendingChoice.candidateUids.length, 0);
      }
    }
    const actor = state.activePlayer;
    const commands = getLegalCommands(state, actor);
    if (commands.length === 0) break;
    state = applyCommand(state, actor, pickCommand(moveRng, commands));
  }
});

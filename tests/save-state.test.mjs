// Save/resume schema: round-trip, version/catalog guards, migration scaffold,
// corruption handling, and settings defaults.
import assert from "node:assert/strict";
import test from "node:test";

import {
  RULESET_VERSION,
  applyCommand,
  createMatch,
  getLegalCommands,
} from "../lib/game-engine.ts";
import {
  DEFAULT_SETTINGS,
  SAVE_SCHEMA_VERSION,
  deserializeMatch,
  deserializeSettings,
  serializeMatch,
  serializeSettings,
} from "../lib/save-state.ts";
import { STARTER_DECKS } from "../lib/starter-decks.ts";

function midMatchState(steps) {
  let state = createMatch(STARTER_DECKS[0].cardIds, STARTER_DECKS[1].cardIds, { seed: 8 });
  for (let i = 0; i < steps && state.status === "playing"; i += 1) {
    const actor = state.activePlayer;
    const commands = getLegalCommands(state, actor);
    const cmd = commands.find((c) => c.type === "playCard") ?? commands[0];
    state = applyCommand(state, actor, cmd.type === "playCard" ? { type: "playCard", uid: cmd.uid, mode: cmd.modes?.[0] } : cmd);
  }
  return state;
}

function saveInput(match) {
  return {
    difficulty: "pro",
    deckName: "All Court",
    aiName: "AI",
    aiStyle: "quick",
    p1DeckIds: STARTER_DECKS[0].cardIds,
    p2DeckIds: STARTER_DECKS[1].cardIds,
    match,
  };
}

test("a mid-match state round-trips and remains playable", () => {
  const match = midMatchState(12);
  const result = deserializeMatch(serializeMatch(saveInput(match)));
  assert.equal(result.status, "ok");
  assert.equal(result.record.match.turn, match.turn);
  assert.equal(result.record.match.phase, match.phase);
  assert.equal(result.record.match.activePlayer, match.activePlayer);

  // The restored match keeps advancing legally to completion.
  let state = result.record.match;
  let steps = 0;
  while (state.status === "playing" && steps < 20000) {
    const actor = state.activePlayer;
    const commands = getLegalCommands(state, actor);
    const cmd = commands[0];
    state = applyCommand(state, actor, cmd.type === "playCard" ? { type: "playCard", uid: cmd.uid, mode: cmd.modes?.[0] } : cmd);
    steps += 1;
  }
  assert.equal(state.status, "finished");
});

test("empty/null input reports empty", () => {
  assert.equal(deserializeMatch(null).status, "empty");
  assert.equal(deserializeMatch("").status, "empty");
});

test("corrupt JSON is incompatible, not a crash", () => {
  assert.equal(deserializeMatch("{not json").status, "incompatible");
});

test("a ruleset change refuses the save", () => {
  const raw = serializeMatch(saveInput(midMatchState(6)));
  const tampered = JSON.parse(raw);
  tampered.rulesetVersion = RULESET_VERSION + "-OLD";
  const result = deserializeMatch(JSON.stringify(tampered));
  assert.equal(result.status, "incompatible");
});

test("an unknown schema version is incompatible", () => {
  const raw = serializeMatch(saveInput(midMatchState(6)));
  const tampered = JSON.parse(raw);
  tampered.schemaVersion = SAVE_SCHEMA_VERSION + 99;
  assert.equal(deserializeMatch(JSON.stringify(tampered)).status, "incompatible");
});

test("settings round-trip and fall back to defaults", () => {
  const custom = { sound: false, volume: 0.3, reducedMotion: true };
  assert.deepEqual(deserializeSettings(serializeSettings(custom)), custom);
  assert.deepEqual(deserializeSettings(null), { ...DEFAULT_SETTINGS });
  assert.deepEqual(deserializeSettings("garbage"), { ...DEFAULT_SETTINGS });
  // Out-of-range volume is clamped.
  assert.equal(deserializeSettings(JSON.stringify({ volume: 9 })).volume, 1);
});

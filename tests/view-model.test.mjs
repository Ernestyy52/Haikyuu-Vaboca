// The derived match view model must summarize engine state without deciding
// legality, and cover every phase with a non-empty Thai label + instruction.
import assert from "node:assert/strict";
import test from "node:test";

import {
  applyCommand,
  createMatch,
  getLegalCommands,
} from "../lib/game-engine.ts";
import { describeMatch } from "../lib/view-model.ts";
import { STARTER_DECKS } from "../lib/starter-decks.ts";

test("describeMatch labels and coaches every phase reached in a real match", () => {
  const seen = new Set();
  let state = createMatch(STARTER_DECKS[0].cardIds, STARTER_DECKS[1].cardIds, { seed: 3 });
  let steps = 0;
  while (state.status === "playing" && steps < 20000) {
    const vm = describeMatch(state, "p1");
    seen.add(vm.phase);
    assert.ok(vm.phaseLabel.length > 0, `empty label for ${vm.phase}`);
    assert.ok(vm.instruction.length > 0, `empty instruction for ${vm.phase}`);
    assert.equal(vm.yourTurn, state.activePlayer === "p1" && !vm.finished);
    assert.equal(vm.offensePower, state.pending.offensePower);
    const actor = state.activePlayer;
    const commands = getLegalCommands(state, actor);
    const cmd = commands.find((c) => c.type === "playCard") ?? commands[0];
    state = applyCommand(state, actor, cmd.type === "playCard" ? { type: "playCard", uid: cmd.uid, mode: cmd.modes?.[0] } : cmd);
    steps += 1;
  }
  // A full match exercises the core interactive phases.
  for (const phase of ["serve", "defense", "attack"]) {
    assert.ok(seen.has(phase), `phase ${phase} never described`);
  }
  const finalVm = describeMatch(state, "p1");
  assert.equal(finalVm.finished, true);
  assert.equal(finalVm.phaseLabel, "จบการแข่งขัน");
  assert.equal(typeof finalVm.winnerIsViewer, "boolean");
});

test("describeMatch reflects the viewer's perspective for turn ownership", () => {
  const state = createMatch(STARTER_DECKS[0].cardIds, STARTER_DECKS[1].cardIds, { seed: 3 });
  const p1 = describeMatch(state, "p1");
  const p2 = describeMatch(state, "p2");
  // Exactly one side is on turn at the opening serve.
  assert.notEqual(p1.yourTurn, p2.yourTurn);
});

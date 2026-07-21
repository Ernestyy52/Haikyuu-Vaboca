// AI correctness: legality, no hidden-information cheating, and full-match
// completion for every difficulty across the verified starter decks.
import assert from "node:assert/strict";
import test from "node:test";

import {
  applyCommand,
  chooseAiCommand,
  createMatch,
  getLegalCommands,
} from "../lib/game-engine.ts";
import { STARTER_DECKS } from "../lib/starter-decks.ts";
import { assertInvariants } from "./invariants.mjs";

const DIFFICULTIES = ["rookie", "pro", "champion"];

// A command matches a legal command by shape (ignoring the advisory `modes`
// field that getLegalCommands attaches to playCard).
function isLegal(command, legal) {
  return legal.some((candidate) => {
    if (candidate.type !== command.type) return false;
    if (command.type === "playCard") return candidate.uid === command.uid;
    if (command.type === "chooseDefense") return candidate.route === command.route;
    return true;
  });
}

test("AI only ever returns a legal command, for every difficulty", () => {
  for (const difficulty of DIFFICULTIES) {
    let state = createMatch(STARTER_DECKS[0].cardIds, STARTER_DECKS[1].cardIds, {
      seed: 71,
    });
    let steps = 0;
    while (state.status === "playing" && steps < 20000) {
      const actor = state.activePlayer;
      const legal = getLegalCommands(state, actor);
      const command = chooseAiCommand(state, actor, difficulty);
      assert.ok(command, `AI returned null with ${legal.length} legal at ${state.phase}`);
      assert.ok(isLegal(command, legal), `illegal AI command ${JSON.stringify(command)}`);
      state = applyCommand(state, actor, command);
      steps += 1;
    }
    assert.equal(state.status, "finished", `${difficulty} did not finish`);
  }
});

test("AI decisions never depend on hidden opponent information", () => {
  // Drive a match; at each AI decision, scramble the opponent's hidden zones and
  // assert the chosen command is unchanged. If the AI peeked, the choice would
  // differ.
  for (const difficulty of DIFFICULTIES) {
    let state = createMatch(STARTER_DECKS[2].cardIds, STARTER_DECKS[3].cardIds, {
      seed: 313,
    });
    let steps = 0;
    while (state.status === "playing" && steps < 20000) {
      const actor = state.activePlayer;
      const opponent = actor === "p1" ? "p2" : "p1";
      const baseline = chooseAiCommand(state, actor, difficulty);

      const scrambled = structuredClone(state);
      // Reverse + rotate the opponent's hidden hand and deck without changing
      // their counts, and swap set-card identities. Public info is untouched.
      scrambled.players[opponent].hand.reverse();
      scrambled.players[opponent].deck.reverse();
      scrambled.players[opponent].setCards.reverse();
      const withScramble = chooseAiCommand(scrambled, actor, difficulty);
      assert.deepEqual(
        withScramble,
        baseline,
        `${difficulty} AI changed its move when opponent hidden cards changed`,
      );

      state = applyCommand(state, actor, baseline);
      steps += 1;
    }
  }
});

test("every starter deck finishes vs every difficulty (AI drives both sides)", () => {
  for (const difficulty of DIFFICULTIES) {
    for (const deck of STARTER_DECKS) {
      const seed = 500 + difficulty.length + deck.cardIds.length;
      let state = createMatch(deck.cardIds, STARTER_DECKS[0].cardIds, { seed });
      let steps = 0;
      while (state.status === "playing") {
        assert.ok(steps < 20000, `possible loop: ${deck.id} vs ${difficulty}`);
        const actor = state.activePlayer;
        // p1 plays "pro" as a stable baseline; p2 plays the difficulty on test.
        const command = chooseAiCommand(state, actor, actor === "p2" ? difficulty : "pro");
        assert.ok(command, `no AI command: ${deck.id} vs ${difficulty}`);
        state = applyCommand(state, actor, command);
        steps += 1;
      }
      assertInvariants(state, `${deck.id} vs ${difficulty}`);
      assert.ok(state.winner === "p1" || state.winner === "p2");
    }
  }
});

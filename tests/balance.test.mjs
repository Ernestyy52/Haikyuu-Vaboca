// Balance sanity: a deterministic AI-vs-AI round-robin over the verified starter
// decks must not produce a certain (0% or 100%) matchup, and no deck may be
// dominant or hopeless overall. Official rules are never tuned for balance; this
// guards the starter list only.
import assert from "node:assert/strict";
import test from "node:test";

import {
  applyCommand,
  chooseAiCommand,
  createMatch,
} from "../lib/game-engine.ts";
import { STARTER_DECKS } from "../lib/starter-decks.ts";

const GAMES = 40;

function play(p1Ids, p2Ids, seed) {
  let state = createMatch(p1Ids, p2Ids, { seed });
  let steps = 0;
  while (state.status === "playing" && steps < 20000) {
    const actor = state.activePlayer;
    state = applyCommand(state, actor, chooseAiCommand(state, actor, "pro"));
    steps += 1;
  }
  return state.winner;
}

test("no starter matchup is a certainty and no deck is dominant/hopeless", () => {
  const decks = STARTER_DECKS;
  const wins = decks.map(() => 0);
  const games = decks.map(() => 0);

  for (let i = 0; i < decks.length; i += 1) {
    for (let j = 0; j < decks.length; j += 1) {
      if (i === j) continue;
      let p1Wins = 0;
      for (let g = 0; g < GAMES; g += 1) {
        const seed = (i * 1000 + j * 100 + g * 7 + 1) >>> 0;
        const winner = play(decks[i].cardIds, decks[j].cardIds, seed);
        assert.ok(winner === "p1" || winner === "p2");
        if (winner === "p1") p1Wins += 1;
        wins[winner === "p1" ? i : j] += 1;
        games[i] += 1;
        games[j] += 1;
      }
      const rate = (p1Wins / GAMES) * 100;
      assert.ok(
        rate > 0 && rate < 100,
        `${decks[i].id} vs ${decks[j].id} is a certainty (${rate}%)`,
      );
    }
  }

  for (let i = 0; i < decks.length; i += 1) {
    const overall = (wins[i] / Math.max(1, games[i])) * 100;
    assert.ok(
      overall >= 15 && overall <= 85,
      `${decks[i].id} overall win rate out of band: ${overall.toFixed(0)}%`,
    );
  }
});

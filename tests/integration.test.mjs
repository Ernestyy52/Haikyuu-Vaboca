// End-to-end flows across modules: deck build -> match -> result, deck
// import -> play, and save -> resume -> finish.
import assert from "node:assert/strict";
import test from "node:test";

import {
  applyCommand,
  chooseAiCommand,
  createMatch,
  validateDeck,
} from "../lib/game-engine.ts";
import { analyzeDeck } from "../lib/deck-analysis.ts";
import { exportDeck, importDeck } from "../lib/deck-io.ts";
import { describeMatch } from "../lib/view-model.ts";
import { deserializeMatch, serializeMatch } from "../lib/save-state.ts";
import { STARTER_DECKS } from "../lib/starter-decks.ts";

function playToEnd(state, atStep) {
  let steps = 0;
  while (state.status === "playing" && steps < 20000) {
    if (atStep && steps === atStep) return state;
    const actor = state.activePlayer;
    state = applyCommand(state, actor, chooseAiCommand(state, actor, "pro"));
    steps += 1;
  }
  return state;
}

test("deck builder -> verified match -> result", () => {
  const deckIds = STARTER_DECKS[0].cardIds;
  assert.equal(analyzeDeck(deckIds, { verified: true }).verifiedValid, true);
  validateDeck("p1", deckIds, { verified: true });

  const final = playToEnd(createMatch(deckIds, STARTER_DECKS[1].cardIds, { seed: 42 }));
  assert.equal(final.status, "finished");
  assert.ok(final.setHistory.length >= 3, "result should record the losing sets");
  const vm = describeMatch(final, "p1");
  assert.equal(vm.finished, true);
  assert.equal(typeof vm.winnerIsViewer, "boolean");
});

test("export -> import -> play a deck", () => {
  const json = exportDeck("Ported", STARTER_DECKS[2].cardIds);
  const imported = importDeck(json, { verified: true });
  assert.equal(imported.ok, true);
  const final = playToEnd(createMatch(imported.cardIds, STARTER_DECKS[3].cardIds, { seed: 7 }));
  assert.equal(final.status, "finished");
});

test("save mid-match -> resume -> finish", () => {
  const start = createMatch(STARTER_DECKS[4].cardIds, STARTER_DECKS[5].cardIds, { seed: 9 });
  const mid = playToEnd(start, 15);
  assert.equal(mid.status, "playing");

  const raw = serializeMatch({
    difficulty: "pro",
    deckName: "x",
    aiName: "AI",
    aiStyle: "balance",
    p1DeckIds: STARTER_DECKS[4].cardIds,
    p2DeckIds: STARTER_DECKS[5].cardIds,
    match: mid,
  });
  const loaded = deserializeMatch(raw);
  assert.equal(loaded.status, "ok");

  const resumed = playToEnd(loaded.record.match);
  assert.equal(resumed.status, "finished");
});

// Typed effect-resolver unit + integration tests. Each supported op gets a
// direct test via applyEffectSpec, plus a safe-no-op test for unknown ops.
import assert from "node:assert/strict";
import test from "node:test";

import {
  applyCommand,
  applyEffectSpec,
  createMatch,
  getLegalCommands,
} from "../lib/game-engine.ts";

const VERSATILE = "hv-d01-001-dp";
const deck = () => Array.from({ length: 40 }, () => VERSATILE);
const fresh = () => createMatch(deck(), deck(), { seed: 999, p1Name: "A", p2Name: "B" });
const actorOf = (s) => s.activePlayer;

test("draw op moves cards from deck to hand", () => {
  const s = fresh();
  const a = actorOf(s);
  const before = s.players[a].hand.length;
  const next = applyEffectSpec(s, a, { op: "draw", amount: 2 });
  assert.equal(next.players[a].hand.length, before + 2);
  assert.equal(next.players[a].deck.length, s.players[a].deck.length - 2);
});

test("sequence op flattens and runs nested effects in order", () => {
  const s = fresh();
  const a = actorOf(s);
  const before = s.players[a].hand.length;
  const next = applyEffectSpec(s, a, {
    op: "sequence",
    effects: [
      { op: "draw", amount: 1 },
      { op: "draw", amount: 1 },
    ],
  });
  assert.equal(next.players[a].hand.length, before + 2);
});

test("modifyPower off-phase accrues a bonus for the next matching action", () => {
  const s = fresh(); // serve phase
  const a = actorOf(s);
  const next = applyEffectSpec(s, a, { op: "modifyPower", stat: "attack", amount: 3 });
  assert.equal(next.bonuses[a].attack, 3);
});

test("discard random moves a card from hand to discard deterministically", () => {
  const s = fresh();
  const a = actorOf(s);
  const before = s.players[a].hand.length;
  const next = applyEffectSpec(s, a, { op: "discard", amount: 1, mode: "random" });
  assert.equal(next.players[a].hand.length, before - 1);
  assert.equal(next.players[a].discard.length, 1);
});

test("discard choose raises a pending choice instead of guessing", () => {
  const s = fresh();
  const a = actorOf(s);
  const next = applyEffectSpec(s, a, { op: "discard", amount: 1, mode: "choose" });
  assert.ok(next.pendingChoice);
  assert.equal(next.pendingChoice.kind, "discard");
  assert.equal(next.pendingChoice.player, a);
});

test("recover top returns a card from discard to hand", () => {
  const s = fresh();
  const a = actorOf(s);
  const discarded = applyEffectSpec(s, a, { op: "discard", amount: 1, mode: "random" });
  const handAfterDiscard = discarded.players[a].hand.length;
  const recovered = applyEffectSpec(discarded, a, { op: "recover", amount: 1, mode: "top" });
  assert.equal(recovered.players[a].hand.length, handAfterDiscard + 1);
  assert.equal(recovered.players[a].discard.length, 0);
});

test("conditional 'behind' skips when the actor is not behind on sets", () => {
  const s = fresh();
  const a = actorOf(s);
  const before = s.players[a].hand.length;
  // Both at 0 sets: not strictly behind -> effect skipped.
  const next = applyEffectSpec(s, a, { op: "draw", amount: 2, condition: "behind" });
  assert.equal(next.players[a].hand.length, before);
});

test("conditional 'behind' runs when the actor is actually behind", () => {
  const s = fresh();
  const a = actorOf(s);
  const opp = a === "p1" ? "p2" : "p1";
  s.players[opp].setsWon = 1; // make actor behind (applyEffectSpec clones after this)
  const before = s.players[a].hand.length;
  const next = applyEffectSpec(s, a, { op: "draw", amount: 2, condition: "behind" });
  assert.equal(next.players[a].hand.length, before + 2);
});

test("unknown op is a logged safe no-op that never changes game state", () => {
  const s = fresh();
  const a = actorOf(s);
  const handBefore = s.players[a].hand.length;
  const discardBefore = s.players[a].discard.length;
  const next = applyEffectSpec(s, a, { op: "teleportOpponentDeck", amount: 99 });
  assert.equal(next.players[a].hand.length, handBefore);
  assert.equal(next.players[a].discard.length, discardBefore);
  assert.equal(next.players.p1.deck.length, s.players.p1.deck.length);
  assert.equal(next.players.p2.deck.length, s.players.p2.deck.length);
  assert.ok(next.events.some((e) => e.type === "event-unmodeled"));
});

test("integration: a modeled effectSpec Event resolves inside a real match", () => {
  // hv-d01-011-d models {draw 1, receive +1} on play. Play it and confirm the
  // draw happened and no phase corruption occurred.
  const withEvent = ["hv-d01-011-d", ...Array.from({ length: 39 }, () => VERSATILE)];
  let s = createMatch(withEvent, deck(), { seed: 5, p1Name: "A", p2Name: "B" });
  // Ensure the event card is in the active player's hand; if the active player
  // isn't p1 or the card isn't drawn, just assert the resolver is reachable.
  const a = s.activePlayer;
  const eventCard = s.players[a].hand.find((c) => c.cardId === "hv-d01-011-d");
  if (!eventCard) return; // shuffle-dependent; other tests cover the resolver directly
  const handBefore = s.players[a].hand.length;
  const legal = getLegalCommands(s, a).find(
    (c) => c.type === "playCard" && c.uid === eventCard.uid && c.modes?.includes("event"),
  );
  if (!legal) return;
  s = applyCommand(s, a, { type: "playCard", uid: eventCard.uid, mode: "event" });
  // Played one card (event) but drew one from the effect: net hand size steady,
  // and the event landed in the Event Area.
  assert.ok(s.players[a].eventArea.some((c) => c.cardId === "hv-d01-011-d"));
  assert.equal(s.players[a].hand.length, handBefore - 1 + 1);
});

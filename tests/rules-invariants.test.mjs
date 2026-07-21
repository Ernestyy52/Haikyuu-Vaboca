// Illegal-move rejection, transition, and invariant tests. The simulation gate
// only plays legal moves, so these lock down the validation/error paths and the
// card-conservation fix for superseded court plays.
import assert from "node:assert/strict";
import test from "node:test";

import {
  GameRuleError,
  applyCommand,
  applyEffectSpec,
  chooseDefense,
  createMatch,
  finishBlock,
  getLegalCommands,
  passAction,
  playCard,
} from "../lib/game-engine.ts";
import { assertInvariants } from "./invariants.mjs";

// Hinata DP (hv-d01-001-dp) is playable as every action (serve/block/receive/
// toss/attack, with a legal toss of 0). A 40-copy deck makes phases fully
// deterministic regardless of the shuffle.
const VERSATILE = "hv-d01-001-dp";
const deck = () => Array.from({ length: 40 }, () => VERSATILE);

function fresh() {
  return createMatch(deck(), deck(), { seed: 4242, p1Name: "A", p2Name: "B" });
}

// Play the first legal action-mode card for the active player.
function playAction(state) {
  const actor = state.activePlayer;
  const cmd = getLegalCommands(state, actor).find(
    (c) => c.type === "playCard" && c.modes?.includes("action"),
  );
  assert.ok(cmd, `expected a legal action card at phase ${state.phase}`);
  return applyCommand(state, actor, { type: "playCard", uid: cmd.uid, mode: "action" });
}

function chooseReceiveThenReach(state) {
  // From defense: receive route -> draw -> pass -> receive.
  const defender = state.activePlayer;
  state = applyCommand(state, defender, { type: "chooseDefense", route: "receive" });
  assert.equal(state.phase, "draw");
  state = applyCommand(state, defender, { type: "pass" });
  assert.equal(state.phase, "receive");
  return state;
}

test("a fresh match satisfies all invariants", () => {
  assertInvariants(fresh(), "createMatch");
});

test("playing out of turn is rejected", () => {
  const state = fresh();
  const offTurn = state.activePlayer === "p1" ? "p2" : "p1";
  const uid = state.players[offTurn].hand[0].uid;
  assert.throws(() => playCard(state, offTurn, uid, "action"), GameRuleError);
});

test("choosing defense outside the defense phase is rejected", () => {
  const state = fresh(); // phase = serve
  assert.throws(() => chooseDefense(state, state.activePlayer, "receive"), GameRuleError);
});

test("finishing a block with zero blockers is rejected", () => {
  let state = fresh();
  state = playAction(state); // serve -> defense
  const defender = state.activePlayer;
  state = applyCommand(state, defender, { type: "chooseDefense", route: "block" });
  assert.equal(state.phase, "block");
  assert.throws(() => finishBlock(state, defender), GameRuleError);
});

test("passing while a required character is still legal is rejected", () => {
  const state = fresh(); // serve phase with legal serve cards in hand
  assert.throws(() => passAction(state, state.activePlayer), GameRuleError);
});

test("a superseded court play is discarded, never lost (card conservation)", () => {
  let state = fresh();
  state = playAction(state); // p? serves -> defense
  state = chooseReceiveThenReach(state); // defender to receive phase
  const defender = state.activePlayer;
  state = playAction(state); // defender receive -> toss
  const receiveUid = state.court.receive.card.uid;
  assert.equal(state.court.receive.player, defender);
  state = playAction(state); // toss -> attack
  state = playAction(state); // attack -> defense (original server defends)
  assert.equal(state.phase, "defense");

  state = chooseReceiveThenReach(state); // original server to receive phase
  const counterReceiver = state.activePlayer;
  assert.notEqual(counterReceiver, defender);
  state = playAction(state); // counter receive OVERWRITES court.receive

  // The defender's original receive card must now sit in their discard, and the
  // whole match must still hold 80 cards.
  assert.ok(
    state.players[defender].discard.some((c) => c.uid === receiveUid),
    "superseded receive card should be in the defender's discard",
  );
  assert.equal(state.court.receive.card.uid !== receiveUid, true);
  assertInvariants(state, "after counter-rally supersede");
});

test("resolveChoice validates ownership, id, and selection bounds", () => {
  const base = fresh();
  const actor = base.activePlayer;
  // Force a pending discard choice deterministically.
  const state = applyEffectSpec(base, actor, { op: "discard", amount: 1, mode: "choose" });
  assert.ok(state.pendingChoice, "expected a pending choice");
  const { id, candidateUids } = state.pendingChoice;
  const other = actor === "p1" ? "p2" : "p1";

  // Wrong resolver, wrong id, out-of-range count all rejected.
  assert.throws(
    () => applyCommand(state, other, { type: "resolveChoice", choiceId: id, cardUids: [candidateUids[0]] }),
    GameRuleError,
  );
  assert.throws(
    () => applyCommand(state, actor, { type: "resolveChoice", choiceId: "bogus", cardUids: [candidateUids[0]] }),
    GameRuleError,
  );
  assert.throws(
    () => applyCommand(state, actor, { type: "resolveChoice", choiceId: id, cardUids: [] }),
    GameRuleError,
  );
  assert.throws(
    () =>
      applyCommand(state, actor, {
        type: "resolveChoice",
        choiceId: id,
        cardUids: [candidateUids[0], candidateUids[1]],
      }),
    GameRuleError,
  );

  // A valid single-card selection resolves and preserves conservation.
  const resolved = applyCommand(state, actor, {
    type: "resolveChoice",
    choiceId: id,
    cardUids: [candidateUids[0]],
  });
  assert.equal(resolved.pendingChoice, null);
  assert.ok(resolved.players[actor].discard.some((c) => c.uid === candidateUids[0]));
  assertInvariants(resolved, "after resolveChoice");
});

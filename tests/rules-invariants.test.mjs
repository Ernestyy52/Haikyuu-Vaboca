// Illegal-move rejection, transition, and invariant tests. The simulation gate
// only plays legal moves, so these lock down the validation/error paths and the
// card-conservation fix for superseded court plays.
import assert from "node:assert/strict";
import test from "node:test";

import {
  CARD_DEFINITIONS,
  GameRuleError,
  applyCommand,
  applyEffectSpec,
  chooseDefense,
  createMatch,
  declareLost,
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
const VERSATILE_NAME = CARD_DEFINITIONS[VERSATILE].name;
// Distinctly named all-action CHARACTERs used to satisfy the §1-4-5-4-1
// Card-Name restriction when a rally/block needs multiple distinct names.
const DISTINCT = "hv-d01-010-d"; // Azumane Asahi (legal toss of 0)
const DISTINCT_B = "hv-d01-008-d"; // Sawamura Daichi
const DISTINCT_C = "hv-d01-009-d"; // Sugawara Koushi
const deck = () => Array.from({ length: 40 }, () => VERSATILE);

// Replace one hand card in place, preserving its uid so card conservation
// (40 uids per owner, derived from the uid prefix) still holds.
function swapHandCard(state, actor, cardId) {
  const hand = state.players[actor].hand;
  assert.ok(hand.length > 0, `expected ${actor} to hold a card to swap`);
  const slot = hand[0];
  hand[0] = {
    uid: slot.uid,
    cardId,
    cardNo: CARD_DEFINITIONS[cardId]?.cardNo ?? cardId,
    owner: actor,
  };
  return hand[0];
}

function hasLegalActionPlay(state, actor) {
  return getLegalCommands(state, actor).some(
    (command) => command.type === "playCard" && command.modes?.includes("action"),
  );
}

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

// §5-6-2: Block is legal only against an incoming Attack. Drive serve -> receive
// rally so the original server is now defending an Attack and may choose Block.
function reachAttackDefense(state) {
  state = playAction(state); // server serves -> defense (ball origin: serve)
  const receiver = state.activePlayer;
  state = chooseReceiveThenReach(state); // receiver -> receive phase
  state = playAction(state); // receive (VERSATILE) -> toss
  swapHandCard(state, receiver, DISTINCT); // distinct toss name (§1-4-5-4-1)
  state = playAction(state); // toss -> attack
  state = playAction(state); // attack (VERSATILE, != toss name) -> defense, origin: attack
  assert.equal(state.phase, "defense");
  assert.equal(state.pending.ballOrigin, "attack");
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
  let state = reachAttackDefense(fresh());
  const defender = state.activePlayer;
  state = applyCommand(state, defender, { type: "chooseDefense", route: "block" });
  assert.equal(state.phase, "block");
  assert.throws(() => finishBlock(state, defender), GameRuleError);
});

test("Block may be chosen only against an Attack, never a serve/block return (§5-6-2)", () => {
  // A fresh serve: the defender may Receive but not Block.
  let state = fresh();
  state = playAction(state); // serve -> defense (origin: serve)
  const defender = state.activePlayer;
  const legal = getLegalCommands(state, defender);
  assert.ok(legal.some((c) => c.type === "chooseDefense" && c.route === "receive"));
  assert.ok(
    !legal.some((c) => c.type === "chooseDefense" && c.route === "block"),
    "Block must not be offered against a serve",
  );
  assert.throws(
    () => applyCommand(state, defender, { type: "chooseDefense", route: "block" }),
    GameRuleError,
  );
  // Against an Attack, Block becomes legal.
  const atk = reachAttackDefense(fresh());
  assert.ok(
    getLegalCommands(atk, atk.activePlayer).some(
      (c) => c.type === "chooseDefense" && c.route === "block",
    ),
    "Block must be offered against an attack",
  );
});

test("passing while a required character is still legal is rejected", () => {
  const state = fresh(); // serve phase with legal serve cards in hand
  assert.throws(() => passAction(state, state.activePlayer), GameRuleError);
});

test("a superseded court Character becomes Guts, never lost (§8-3, card conservation)", () => {
  let state = fresh();
  state = playAction(state); // p? serves -> defense
  state = chooseReceiveThenReach(state); // defender to receive phase
  const defender = state.activePlayer;
  state = playAction(state); // defender receive -> toss
  const receiveUid = state.court.receive.card.uid;
  assert.equal(state.court.receive.player, defender);
  // §1-4-5-4-1: the toss may not reuse the receive's Card Name, so swap one
  // mono-hand card for a distinctly named all-action CHARACTER (Azumane, toss 0)
  // to keep the incoming offense low enough for the counter-receive to clear.
  swapHandCard(state, defender, DISTINCT);
  state = playAction(state); // toss (distinct name) -> attack
  state = playAction(state); // attack -> defense (original server defends)
  assert.equal(state.phase, "defense");

  state = chooseReceiveThenReach(state); // original server to receive phase
  const counterReceiver = state.activePlayer;
  assert.notEqual(counterReceiver, defender);
  state = playAction(state); // counter receive OVERWRITES court.receive

  // §8-3-1-1: the defender's original receive Character is now Guts beneath the
  // new receive Character — not in discard — and conservation still holds (80).
  assert.equal(state.court.receive.card.uid !== receiveUid, true);
  assert.ok(
    (state.court.receive.guts ?? []).some((c) => c.uid === receiveUid),
    "superseded receive Character should be Guts under the new receive",
  );
  assert.ok(
    !state.players[defender].discard.some((c) => c.uid === receiveUid),
    "superseded Character must NOT be discarded (it became Guts)",
  );
  assertInvariants(state, "after counter-rally supersede");
});

test("Guts under a court Character go to discard when the set is lost (conservation)", () => {
  let state = fresh();
  state = playAction(state); // serve -> defense
  state = chooseReceiveThenReach(state); // defender -> receive
  const defender = state.activePlayer;
  state = playAction(state); // receive
  const buriedUid = state.court.receive.card.uid;
  swapHandCard(state, defender, DISTINCT);
  state = playAction(state); // toss -> attack
  state = playAction(state); // attack -> defense (server defends)
  state = chooseReceiveThenReach(state); // server -> receive
  state = playAction(state); // counter receive buries the defender's receive as Guts
  assert.ok((state.court.receive.guts ?? []).some((c) => c.uid === buriedUid));

  // When the current turn player Losts, the whole court (Characters + their Guts)
  // moves to discard; the buried card must reappear and conservation must hold.
  const loser = state.activePlayer;
  state = declareLost(state, loser, "test set loss with buried Guts");
  const buriedOwner = buriedUid.startsWith("p1-") ? "p1" : "p2";
  assert.ok(
    state.players[buriedOwner].discard.some((c) => c.uid === buriedUid),
    "a buried Guts card must reach discard on set loss",
  );
  assertInvariants(state, "after set loss with buried Guts");
});

test("Toss/Attack Card-Name entrance restriction fires and is not a no-op (§1-4-5-4-1)", () => {
  let state = fresh();
  state = playAction(state); // serve -> defense
  state = chooseReceiveThenReach(state); // defender -> receive phase
  const defender = state.activePlayer;
  state = playAction(state); // receive (VERSATILE) -> toss phase
  assert.equal(state.phase, "toss");
  assert.equal(CARD_DEFINITIONS[state.court.receive.card.cardId].name, VERSATILE_NAME);

  // A same-named CHARACTER may not be played as Toss: no legal action play, and
  // forcing it throws citing the rule.
  assert.ok(
    !hasLegalActionPlay(state, defender),
    "a Toss sharing the Receive Card Name must be illegal",
  );
  const sameName = state.players[defender].hand.find((c) => c.cardId === VERSATILE);
  assert.throws(() => playCard(state, defender, sameName.uid, "action"), GameRuleError);

  // A distinctly named CHARACTER is a legal Toss.
  swapHandCard(state, defender, DISTINCT);
  assert.ok(hasLegalActionPlay(state, defender), "a distinctly named Toss must be legal");
  state = playAction(state); // toss (DISTINCT) -> attack phase
  assert.equal(state.phase, "attack");

  // Attack is restricted only against the Toss name — reusing the Receive name
  // (VERSATILE) as Attack is explicitly allowed.
  assert.ok(
    hasLegalActionPlay(state, defender),
    "Attack may reuse the Receive Card Name (only Toss name is restricted)",
  );
});

test("two same-named blockers cannot coexist in the Block area (§1-4-5-4-1)", () => {
  let state = reachAttackDefense(fresh());
  const defender = state.activePlayer;
  state = applyCommand(state, defender, { type: "chooseDefense", route: "block" });
  assert.equal(state.phase, "block");
  state = playAction(state); // first blocker (VERSATILE)
  assert.equal(state.court.blockers.length, 1);
  // Every remaining hand card shares that name, so no second blocker is legal.
  assert.ok(
    !hasLegalActionPlay(state, defender),
    "a second blocker sharing a Card Name must be illegal",
  );
  // A distinctly named blocker is legal again.
  swapHandCard(state, defender, DISTINCT);
  assert.ok(hasLegalActionPlay(state, defender), "a distinctly named second blocker must be legal");
});

test("Block area holds at most 3 blockers (§1-4-5-4-1)", () => {
  let state = reachAttackDefense(fresh());
  const defender = state.activePlayer;
  state = applyCommand(state, defender, { type: "chooseDefense", route: "block" });
  assert.equal(state.phase, "block");

  // Three distinctly named blockers are placed one at a time.
  state = playAction(state); // blocker 1 (VERSATILE)
  swapHandCard(state, defender, DISTINCT);
  state = playAction(state); // blocker 2
  swapHandCard(state, defender, DISTINCT_B);
  state = playAction(state); // blocker 3
  assert.equal(state.court.blockers.length, 3);

  // A 4th blocker is illegal even with a fresh distinct name (capacity is full).
  swapHandCard(state, defender, DISTINCT_C);
  assert.ok(
    !hasLegalActionPlay(state, defender),
    "a 4th blocker must be illegal once the Block area holds 3",
  );
  assert.throws(() => {
    const fourth = state.players[defender].hand.find((c) => c.cardId === DISTINCT_C);
    return playCard(state, defender, fourth.uid, "action");
  }, GameRuleError);
  assertInvariants(state, "block area capped at 3");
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

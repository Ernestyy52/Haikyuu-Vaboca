import assert from "node:assert/strict";
import test from "node:test";

import {
  CARD_DEFINITIONS,
  CARD_DEFINITIONS_BY_CARD_NO,
  CATALOG_VERSION,
  MATCH_RULES,
  RULESET_VERSION,
  applyCommand,
  applyEffectSpec,
  chooseDefense,
  chooseAiCommand,
  createMatch,
  declareLost,
  finishBlock,
  getCardKind,
  getCardPlayModes,
  getCardRulesIdentity,
  getCharacterStat,
  getLegalCommands,
  isCharacterPlayableAs,
  passAction,
  playCard,
  sanitizeMatchForPlayer,
} from "../lib/game-engine.ts";

const definitions = Object.values(CARD_DEFINITIONS);
const allActionCharacter = definitions.find((card) =>
  getCardKind(card) === "character" &&
  ["serve", "block", "receive", "toss", "attack"].every(
    (action) => getCharacterStat(card, action) !== null,
  ) &&
  getCharacterStat(card, "receive") >= getCharacterStat(card, "serve") &&
  getCharacterStat(card, "block") * 2 >= getCharacterStat(card, "serve")
);
const eventCard = definitions.find(
  (card) => getCardKind(card) === "event" && !card.effectSpec,
);
const allDashCharacter = definitions.find((card) =>
  getCardKind(card) === "character" &&
  ["serve", "block", "receive", "toss", "attack"].every(
    (action) => getCharacterStat(card, action) === null,
  ) &&
  card.timings?.length
);

assert.ok(allActionCharacter, "catalog needs one CHARACTER usable in every action");
assert.ok(eventCard, "catalog needs one EVENT");
assert.ok(allDashCharacter, "catalog needs one all-dash CHARACTER support");

const characterId = allActionCharacter.id;
const eventId = eventCard.id;

function deck(eventCount = 0) {
  return [
    ...Array.from({ length: MATCH_RULES.deckSize - eventCount }, () => characterId),
    ...Array.from({ length: eventCount }, () => eventId),
  ];
}

function match(seed = 77) {
  return createMatch(deck(), deck(), { seed, p1Name: "P1", p2Name: "P2" });
}

function other(player) {
  return player === "p1" ? "p2" : "p1";
}

function inject(state, actor, definition) {
  const instance = {
    uid: `injected-${actor}-${definition.id}-${state.turn}-${state.players[actor].hand.length}`,
    cardId: definition.id,
    cardNo: getCardRulesIdentity(definition),
    owner: actor,
  };
  state.players[actor].hand.push(instance);
  return instance;
}

function playFirstAction(state, actor) {
  const card = state.players[actor].hand.find((candidate) =>
    getCardPlayModes(state, actor, candidate).includes("action")
  );
  assert.ok(card, `expected a legal CHARACTER during ${state.phase}`);
  return playCard(state, actor, card.uid, "action");
}

// Distinctly named CHARACTERs usable in every action. A rally chain must use
// distinct Card Names (§1-4-5-4-1): Toss may not share a name with Receive, and
// Attack may not share a name with Toss; two blockers may not share a name.
const distinctActionChars = (() => {
  const seen = new Set();
  const list = [];
  for (const card of definitions) {
    if (
      getCardKind(card) === "character" &&
      ["serve", "block", "receive", "toss", "attack"].every(
        (action) => getCharacterStat(card, action) !== null,
      ) &&
      card.name &&
      !seen.has(card.name)
    ) {
      seen.add(card.name);
      list.push(card);
    }
  }
  return list;
})();
assert.ok(
  distinctActionChars.length >= 4,
  "catalog needs >=4 distinctly named all-action CHARACTERs",
);

// Build a hand instance for a specific definition (uid keeps a p1-/p2- prefix so
// card-conservation counting still resolves an owner).
function instanceOf(actor, definition, tag) {
  return {
    uid: `${actor}-inj-${definition.id}-${tag}`,
    cardId: definition.id,
    cardNo: getCardRulesIdentity(definition),
    owner: actor,
  };
}

function playByDef(state, actor, definition) {
  const card = state.players[actor].hand.find(
    (candidate) =>
      candidate.cardId === definition.id &&
      getCardPlayModes(state, actor, candidate).includes("action"),
  );
  assert.ok(card, `expected a legal ${definition.name} during ${state.phase}`);
  return playCard(state, actor, card.uid, "action");
}

// §5-6-2: Block is legal only against an Attack. Serve, then the receiver runs a
// full receive->toss->attack rally (distinct Card Names), leaving the original
// server defending an Attack with the option to Block.
function reachAttackDefense(state) {
  const server = state.server;
  const receiver = other(server);
  state = playFirstAction(state, server); // serve -> defense (origin serve)
  state = chooseDefense(state, receiver, "receive");
  state = passAction(state, receiver); // draw -> receive
  const serveOffense = getCharacterStat(allActionCharacter, "serve");
  const rcv = distinctActionChars.find((c) => getCharacterStat(c, "receive") >= serveOffense);
  const toss = distinctActionChars.find((c) => c.name !== rcv.name);
  const atk = distinctActionChars.find((c) => c.name !== toss.name);
  state.players[receiver].hand = [
    instanceOf(receiver, rcv, "r"),
    instanceOf(receiver, toss, "t"),
    instanceOf(receiver, atk, "a"),
  ];
  state = playByDef(state, receiver, rcv); // receive -> toss
  state = playByDef(state, receiver, toss); // toss -> attack
  state = playByDef(state, receiver, atk); // attack -> defense (origin attack)
  assert.equal(state.phase, "defense");
  assert.equal(state.activePlayer, server);
  assert.equal(state.pending.ballOrigin, "attack");
  return state;
}

test("BREAK deck contract is exactly 40 cards with at most 8 Events", () => {
  assert.throws(() => createMatch(deck().slice(0, 39), deck(), { seed: 1 }), /40/);
  assert.doesNotThrow(() => createMatch(deck(8), deck(8), { seed: 1 }));
  assert.throws(() => createMatch(deck(9), deck(), { seed: 1 }), /8/);
});

test("setup reserves two face-down Set Cards and draws six", () => {
  const state = match();
  assert.equal(state.rulesetVersion, RULESET_VERSION);
  assert.equal(state.catalogVersion, CATALOG_VERSION);
  for (const player of ["p1", "p2"]) {
    assert.equal(state.players[player].setCards.length, 2);
    assert.equal(state.players[player].hand.length, 6);
    assert.equal(state.players[player].deck.length, 32);
  }

  const p1View = sanitizeMatchForPlayer(state, "p1");
  assert.equal(p1View.players.p1.setCards.length, 0);
  assert.equal(p1View.players.p2.setCards.length, 0);
  assert.equal(p1View.players.p1.hiddenSetCardCount, 2);
  assert.equal(p1View.players.p2.hiddenSetCardCount, 2);
  assert.equal(p1View.players.p2.hand.length, 0);
  assert.equal(p1View.players.p2.hiddenHandCount, 6);
});

test("null is illegal while numeric zero is a legal CHARACTER stat", () => {
  const zeroCard = {
    id: "zero",
    name: "Zero",
    kind: "character",
    stats: { serve: 0, block: 0, receive: 0, toss: 0, attack: 0 },
    playableAs: ["serve", "block", "receive", "toss", "attack"],
  };
  const dashCard = {
    id: "dash",
    name: "Dash",
    kind: "character",
    stats: { serve: null, block: 0, receive: 0, toss: 0, attack: 0 },
    playableAs: ["block", "receive", "toss", "attack"],
  };
  const legacyDash = {
    id: "legacy-dash",
    name: "Legacy Dash",
    type: "player",
    stats: { serve: 0, block: 0, receive: 0, set: 0, attack: 0, canServe: false },
  };
  assert.equal(getCharacterStat(zeroCard, "serve"), 0);
  assert.equal(isCharacterPlayableAs(zeroCard, "serve"), true);
  assert.equal(getCharacterStat(dashCard, "serve"), null);
  assert.equal(isCharacterPlayableAs(dashCard, "serve"), false);
  assert.equal(getCharacterStat(legacyDash, "serve"), null);
});

test("serve does not auto-draw; Receive route is draw then receive, toss, attack", () => {
  let state = match(3);
  const server = state.server;
  const defender = other(server);

  state = playFirstAction(state, server);
  assert.equal(state.phase, "defense");
  assert.equal(state.players[server].hand.length, 5, "serve must not draw a replacement");
  assert.equal(state.pending.offensePower, getCharacterStat(allActionCharacter, "serve"));

  state = chooseDefense(state, defender, "receive");
  assert.equal(state.phase, "draw");
  assert.equal(state.players[defender].hand.length, 7);
  assert.ok(getLegalCommands(state, defender).some((command) => command.type === "pass"));

  state = passAction(state, defender);
  assert.equal(state.phase, "receive");

  // §1-4-5-4-1: Receive→Toss→Attack must use distinct Card Names. Replace the
  // mono hand with three distinctly named all-action CHARACTERs (the receiver
  // strong enough to clear the serve). Each play removes exactly one card with
  // no auto-draw, so the hand shrinks 3 → 2 → 1 → 0.
  const serveOffense = getCharacterStat(allActionCharacter, "serve");
  const receiver = distinctActionChars.find(
    (card) => getCharacterStat(card, "receive") >= serveOffense,
  );
  const tosser = distinctActionChars.find((card) => card.name !== receiver.name);
  const attacker = distinctActionChars.find((card) => card.name !== tosser.name);
  assert.ok(receiver && tosser && attacker);
  state.players[defender].hand = [
    instanceOf(defender, receiver, "receive"),
    instanceOf(defender, tosser, "toss"),
    instanceOf(defender, attacker, "attack"),
  ];

  state = playByDef(state, defender, receiver);
  assert.equal(state.phase, "toss", "receive must clear the serve to reach toss");
  assert.equal(state.players[defender].hand.length, 2, "receive must not auto-draw");
  state = playByDef(state, defender, tosser);
  assert.equal(state.phase, "attack");
  assert.equal(state.players[defender].hand.length, 1);
  state = playByDef(state, defender, attacker);
  assert.equal(state.phase, "defense");
  assert.equal(state.activePlayer, server);
  assert.equal(state.players[defender].hand.length, 0);
  assert.equal(
    state.pending.offensePower,
    getCharacterStat(tosser, "toss") + getCharacterStat(attacker, "attack"),
  );
});

test("Block route combines blockers; a successful Block continues the rally at power zero", () => {
  // §5-6-2: Block is legal only against an Attack. Drive a rally to an attack;
  // the original server (the blocker) then defends and chooses Block.
  let state = reachAttackDefense(match(5));
  const blocker = state.activePlayer;
  const attacker = other(blocker);
  const attackOffense = state.pending.offensePower;
  state = chooseDefense(state, blocker, "block");
  assert.equal(state.phase, "block");

  // §1-4-5-4-1: two blockers must have distinct Card Names; pick a pair whose
  // combined Block clears the incoming attack so the Block succeeds.
  const blocker1 = distinctActionChars[0];
  const blocker2 = distinctActionChars.find(
    (card) =>
      card.name !== blocker1.name &&
      getCharacterStat(blocker1, "block") + getCharacterStat(card, "block") >= attackOffense,
  );
  assert.ok(blocker2, "need two distinctly named blockers clearing the attack");
  state.players[blocker].hand = [
    instanceOf(blocker, blocker1, "block1"),
    instanceOf(blocker, blocker2, "block2"),
  ];

  state = playByDef(state, blocker, blocker1);
  state = playByDef(state, blocker, blocker2);
  assert.equal(state.court.blockers.length, 2);
  assert.equal(
    state.pending.blockPower,
    getCharacterStat(blocker1, "block") + getCharacterStat(blocker2, "block"),
  );
  state = finishBlock(state, blocker);

  // Successful Block: the blocker becomes offense at power 0; the ball returns to
  // the former attacker, who must now defend it.
  assert.equal(state.phase, "defense");
  assert.equal(state.activePlayer, attacker);
  assert.equal(state.pending.offensePlayer, blocker);
  assert.equal(state.pending.offensePower, 0);
  assert.equal(state.pending.ballOrigin, "block");
  assert.equal(state.court.blockers.length, 0);
  assert.equal(state.players[blocker].lostSets, 0);
});

test("Block cannot be committed with zero blockers; pass records Lost", () => {
  let state = reachAttackDefense(match(6));
  const blocker = state.activePlayer;
  state = chooseDefense(state, blocker, "block");
  assert.ok(!getLegalCommands(state, blocker).some((command) => command.type === "finishBlock"));
  assert.throws(() => finishBlock(state, blocker), /อย่างน้อย 1 ใบ/);
  const next = passAction(state, blocker);
  assert.equal(next.players[blocker].lostSets, 1);
  assert.equal(next.phase, "serve");
});

test("the third Lost ends the match and earlier losses recover Set Cards", () => {
  let state = match(9);
  const firstLoser = state.activePlayer;
  const expectedWinner = other(firstLoser);

  state = declareLost(state, state.activePlayer, "test loss 1");
  assert.equal(state.players[firstLoser].setCards.length, 1);
  state = declareLost(state, state.activePlayer, "test loss 2");
  state = declareLost(state, state.activePlayer, "test loss 3");
  assert.equal(state.players[firstLoser].setCards.length, 0);
  state = declareLost(state, state.activePlayer, "test loss 4");
  state = declareLost(state, state.activePlayer, "test loss 5");

  assert.equal(state.status, "finished");
  assert.equal(state.phase, "finished");
  assert.equal(state.players[firstLoser].lostSets, 3);
  assert.equal(state.winner, expectedWinner);
  assert.equal(state.players[expectedWinner].setsWon, 3);
});

test("Lost/pass fallback always progresses a required phase with no legal CHARACTER", () => {
  const state = match(11);
  const actor = state.activePlayer;
  state.players[actor].hand = [];
  const commands = getLegalCommands(state, actor);
  assert.ok(commands.some((command) => command.type === "lost"));
  const next = passAction(state, actor);
  assert.equal(next.setNumber, 2);
  assert.equal(next.phase, "serve");
  assert.equal(next.server, other(actor));
});

test("AI command loop progresses through every interactive phase and finishes", () => {
  let state = match(31);
  let steps = 0;
  while (state.status === "playing" && steps < 600) {
    const actor = state.activePlayer;
    const command = chooseAiCommand(state, actor, "champion");
    assert.ok(command, `AI needs a command during ${state.phase}`);
    state = applyCommand(state, actor, command);
    steps += 1;
  }
  assert.equal(state.status, "finished");
  assert.ok(steps < 600);
});

test("an unmodeled Event resolves safely into Event Area without changing phase", () => {
  const state = match(13);
  const actor = state.activePlayer;
  state.phase = eventCard.timings?.[0] ?? "serve";
  const card = inject(state, actor, eventCard);
  assert.deepEqual(getCardPlayModes(state, actor, card), ["event"]);
  const next = playCard(state, actor, card.uid, "event");
  assert.equal(next.phase, state.phase);
  assert.ok(next.players[actor].eventArea.some((item) => item.uid === card.uid));
  assert.ok(next.events.some((event) => event.type === "event-unmodeled"));
});

test("all-dash CHARACTER with timing can be used from hand into Event Area", () => {
  const state = match(15);
  const actor = state.activePlayer;
  state.phase = allDashCharacter.timings[0];
  const card = inject(state, actor, allDashCharacter);
  assert.deepEqual(getCardPlayModes(state, actor, card), ["event"]);
  const next = playCard(state, actor, card.uid, "event");
  assert.ok(next.players[actor].eventArea.some((item) => item.uid === card.uid));
  assert.equal(next.phase, state.phase);
});

test("simple effectSpec supports draw, power modifier, choice, and safe unknown op", () => {
  let state = match(17);
  const actor = state.activePlayer;
  const beforeHand = state.players[actor].hand.length;
  state = applyEffectSpec(state, actor, { op: "draw", count: 1 });
  assert.equal(state.players[actor].hand.length, beforeHand + 1);

  state = applyEffectSpec(state, actor, { op: "modifyPower", stat: "serve", amount: 2 });
  state = playFirstAction(state, actor);
  assert.equal(
    state.pending.servePower,
    getCharacterStat(allActionCharacter, "serve") + 2,
  );

  const choiceActor = state.activePlayer;
  state = applyEffectSpec(state, choiceActor, {
    op: "sequence",
    effects: [
      { op: "draw", count: 1 },
      { op: "discard", count: 1, mode: "choose" },
    ],
  });
  assert.ok(state.pendingChoice);
  const choice = state.pendingChoice;
  state = applyCommand(state, choiceActor, {
    type: "resolveChoice",
    choiceId: choice.id,
    cardUids: [choice.candidateUids[0]],
  });
  assert.equal(state.pendingChoice, null);

  state = applyEffectSpec(state, state.activePlayer, { op: "futureOfficialEffect" });
  assert.equal(state.status, "playing");
  assert.ok(state.events.some((event) =>
    event.type === "event-unmodeled" && event.message.includes("futureOfficialEffect")
  ));
});

test("cardNo, not art id, is the canonical rules identity", () => {
  const variantGroup = Object.values(CARD_DEFINITIONS_BY_CARD_NO).find(
    (cards) => cards.length > 1,
  );
  assert.ok(variantGroup, "catalog should contain at least one art variant");
  const identity = getCardRulesIdentity(variantGroup[0]);
  assert.ok(variantGroup.every((card) => getCardRulesIdentity(card) === identity));
  assert.ok(new Set(variantGroup.map((card) => card.id)).size > 1);
});

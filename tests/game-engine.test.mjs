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
const alternateBlockCharacter = definitions.find((card) =>
  getCardKind(card) === "character" &&
  card.name !== allActionCharacter.name &&
  getCharacterStat(card, "block") !== null &&
  getCharacterStat(card, "block") + getCharacterStat(allActionCharacter, "block") >=
    getCharacterStat(allActionCharacter, "serve")
);

assert.ok(alternateBlockCharacter, "catalog needs a distinct legal blocker");

function deck(eventCount = 0) {
  return [
    ...Array.from({ length: MATCH_RULES.deckSize - eventCount }, () => characterId),
    ...Array.from({ length: eventCount }, () => eventId),
  ];
}

function match(seed = 77) {
  let state = createMatch(deck(), deck(), { seed, p1Name: "P1", p2Name: "P2" });
  state = applyCommand(state, state.activePlayer, { type: "mulligan", cardUids: [] });
  state = applyCommand(state, state.activePlayer, { type: "mulligan", cardUids: [] });
  return state;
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

test("opening Mulligan happens before Set Cards and restores a six-card hand", () => {
  let state = createMatch(deck(), deck(), { seed: 89, p1Name: "P1", p2Name: "P2" });
  const first = state.activePlayer;
  assert.equal(state.phase, "mulligan");
  assert.equal(state.players.p1.setCards.length, 0);
  const selected = state.players[first].hand[0];
  state = applyCommand(state, first, { type: "mulligan", cardUids: [selected.uid] });
  assert.equal(state.players[first].hand.length, 6);
  state = applyCommand(state, state.activePlayer, { type: "mulligan", cardUids: [] });
  assert.equal(state.phase, "serve");
  for (const player of ["p1", "p2"]) {
    assert.equal(state.players[player].setCards.length, 2);
    assert.equal(state.players[player].hand.length, 6);
    assert.equal(state.players[player].deck.length, 32);
  }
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
  state = playFirstAction(state, defender);
  assert.equal(state.phase, "toss");
  assert.equal(state.players[defender].hand.length, 6);
  state = playFirstAction(state, defender);
  assert.equal(state.phase, "attack");
  assert.equal(state.players[defender].hand.length, 5);
  state = playFirstAction(state, defender);
  assert.equal(state.phase, "defense");
  assert.equal(state.activePlayer, server);
  assert.equal(state.players[defender].hand.length, 4);
  assert.equal(
    state.pending.offensePower,
    getCharacterStat(allActionCharacter, "toss") +
      getCharacterStat(allActionCharacter, "attack"),
  );
});

test("Block route combines blockers; a successful Block continues the rally at power zero", () => {
  let state = match(5);
  const originalServer = state.server;
  const defender = other(originalServer);
  state = playFirstAction(state, originalServer);
  state = chooseDefense(state, defender, "block");
  assert.equal(state.phase, "block");
  assert.equal(state.players[defender].hand.length, 6, "Block route does not draw");

  state = playFirstAction(state, defender);
  const sideBlocker = inject(state, defender, alternateBlockCharacter);
  state = playCard(state, defender, sideBlocker.uid, "action");
  assert.equal(state.court.blockers.length, 2);
  assert.equal(
    state.pending.blockPower,
    getCharacterStat(allActionCharacter, "block") +
      getCharacterStat(alternateBlockCharacter, "block"),
  );
  state = finishBlock(state, defender);

  assert.equal(state.phase, "defense");
  assert.equal(state.activePlayer, originalServer);
  assert.equal(state.pending.offensePlayer, defender);
  assert.equal(state.pending.offensePower, 0);
  assert.equal(state.court.blockers.length, 0);
  assert.equal(state.court.block?.card.cardId, characterId, "center blocker remains on court");
  assert.equal(state.players[defender].setsWon, 0);
  assert.equal(state.players[originalServer].lostSets, 0);
});

test("Block selection limits one play to distinct character names", () => {
  let state = match(55);
  const server = state.server;
  const defender = other(server);
  state = playFirstAction(state, server);
  state = chooseDefense(state, defender, "block");
  state = playFirstAction(state, defender);
  const duplicate = state.players[defender].hand.find((card) => card.cardId === characterId);
  assert.ok(duplicate);
  assert.equal(getCardPlayModes(state, defender, duplicate).includes("action"), false);
});

test("Block cannot be committed with zero blockers; pass records Lost", () => {
  let state = match(6);
  const server = state.server;
  const defender = other(server);
  state = playFirstAction(state, server);
  state = chooseDefense(state, defender, "block");
  assert.ok(!getLegalCommands(state, defender).some((command) => command.type === "finishBlock"));
  assert.throws(() => finishBlock(state, defender), /อย่างน้อย 1 ใบ/);
  const next = passAction(state, defender);
  assert.equal(next.players[defender].lostSets, 1);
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

test("power modifiers may reduce a legal stat below zero", () => {
  let state = match(19);
  const actor = state.activePlayer;
  state = applyEffectSpec(state, actor, { op: "modifyPower", stat: "serve", amount: -10 });
  state = playFirstAction(state, actor);
  assert.equal(
    state.pending.servePower,
    getCharacterStat(allActionCharacter, "serve") - 10,
  );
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

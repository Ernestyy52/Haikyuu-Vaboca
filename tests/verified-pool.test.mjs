// Verified Card Pool, Verified-Mode deck validation, support-matrix sync, and
// starter-deck validity + playability.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

import {
  CARD_DEFINITIONS,
  GameRuleError,
  VERIFIED_CARD_POOL,
  applyCommand,
  createMatch,
  getCardSupport,
  getCharacterStat,
  getCardKind,
  getLegalCommands,
  isCardVerified,
  validateDeck,
} from "../lib/game-engine.ts";
import { STARTER_DECKS } from "../lib/starter-decks.ts";
import { assertInvariants } from "./invariants.mjs";

const ACTIONS = ["serve", "block", "receive", "toss", "attack"];

test("every verified card is pure-stats with no ability text or effectSpec", () => {
  assert.ok(VERIFIED_CARD_POOL.size > 0);
  for (const cardId of VERIFIED_CARD_POOL) {
    const support = getCardSupport(cardId);
    assert.equal(support.verified, true);
    assert.equal(support.reason, "vanilla-core-rules");
    assert.equal(support.hasEffectText, false);
    assert.equal(support.hasEffectSpec, false);
    assert.equal(getCardKind(CARD_DEFINITIONS[cardId]), "character");
  }
});

test("verified pool exactly matches catalog cards with no source rules text", async () => {
  const cards = JSON.parse(
    await readFile(new URL("../app/data/cards.json", import.meta.url), "utf8"),
  );
  const notRequired = new Set(
    cards.filter((c) => c.translationStatus === "not-required").map((c) => c.id),
  );
  assert.equal(VERIFIED_CARD_POOL.size, notRequired.size);
  for (const id of VERIFIED_CARD_POOL) assert.ok(notRequired.has(id));
});

test("Verified-Mode validation rejects unverified cards but core validation allows them", () => {
  const verifiedIds = [...VERIFIED_CARD_POOL];
  const verifiedDeck = Array.from({ length: 40 }, (_, i) => verifiedIds[i % verifiedIds.length]);
  // Passes both plain and verified validation.
  validateDeck("p1", verifiedDeck);
  validateDeck("p1", verifiedDeck, { verified: true });

  const unverifiedId = Object.keys(CARD_DEFINITIONS).find((id) => !isCardVerified(id));
  assert.ok(unverifiedId);
  const mixed = [unverifiedId, ...verifiedDeck.slice(1)];
  // Legal by core rules, but rejected in Verified Mode.
  validateDeck("p1", mixed);
  assert.throws(() => validateDeck("p1", mixed, { verified: true }), GameRuleError);
});

test("CARD_SUPPORT_MATRIX.json is in sync with the engine classification", async () => {
  const matrix = JSON.parse(
    await readFile(new URL("../docs/CARD_SUPPORT_MATRIX.json", import.meta.url), "utf8"),
  );
  assert.equal(matrix.summary.totalCards, Object.keys(CARD_DEFINITIONS).length);
  assert.equal(matrix.summary.verified, VERIFIED_CARD_POOL.size);
  for (const entry of matrix.cards) {
    const support = getCardSupport(entry.cardId);
    assert.equal(
      entry.verified,
      support.verified,
      `matrix out of sync for ${entry.cardId} — run: node scripts/build-support-matrix.mjs`,
    );
    assert.equal(entry.reason, support.reason, `reason drift for ${entry.cardId}`);
  }
});

test("there are at least 6 starter decks, all Verified-valid with full action coverage", () => {
  assert.ok(STARTER_DECKS.length >= 6);
  const ids = new Set();
  for (const deck of STARTER_DECKS) {
    assert.ok(!ids.has(deck.id), `duplicate starter id ${deck.id}`);
    ids.add(deck.id);
    assert.equal(deck.cardIds.length, 40);
    validateDeck("p1", deck.cardIds, { verified: true });
    for (const cardId of deck.cardIds) assert.ok(isCardVerified(cardId));
    for (const action of ACTIONS) {
      const covered = deck.cardIds.some(
        (id) => getCharacterStat(CARD_DEFINITIONS[id], action) !== null,
      );
      assert.ok(covered, `${deck.id} cannot perform ${action}`);
    }
  }
});

// Deterministic legal-only playout used to prove starter decks finish.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick(rng, cl) {
  const choice = cl.find((c) => c.type === "resolveChoice");
  if (choice) return { ...choice, cardUids: (choice.candidateUids ?? []).slice(0, choice.min ?? 0) };
  const nonLost = cl.filter((c) => c.type !== "lost");
  const pool = nonLost.length && rng() < 0.97 ? nonLost : cl;
  const cmd = pool[Math.floor(rng() * pool.length)];
  if (cmd.type === "playCard") {
    const m = cmd.modes ?? [];
    return { type: "playCard", uid: cmd.uid, mode: m.length ? m[Math.floor(rng() * m.length)] : undefined };
  }
  return cmd;
}

test("every starter deck finishes a match against every other (no dead-ends)", () => {
  for (let i = 0; i < STARTER_DECKS.length; i += 1) {
    for (let j = 0; j < STARTER_DECKS.length; j += 1) {
      const seed = 1000 + i * 31 + j;
      let state = createMatch(STARTER_DECKS[i].cardIds, STARTER_DECKS[j].cardIds, { seed });
      const rng = mulberry32(seed ^ 0xabcdef);
      let steps = 0;
      while (state.status === "playing") {
        assert.ok(steps < 20000, `possible loop ${STARTER_DECKS[i].id} vs ${STARTER_DECKS[j].id}`);
        const actor = state.activePlayer;
        const commands = getLegalCommands(state, actor);
        assert.ok(commands.length > 0, `dead-end ${STARTER_DECKS[i].id} vs ${STARTER_DECKS[j].id}`);
        state = applyCommand(state, actor, pick(rng, commands));
        steps += 1;
      }
      assertInvariants(state, `${STARTER_DECKS[i].id} vs ${STARTER_DECKS[j].id}`);
      assert.ok(state.winner === "p1" || state.winner === "p2");
    }
  }
});

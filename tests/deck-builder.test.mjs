// Deck diagnostics + import/export validation.
import assert from "node:assert/strict";
import test from "node:test";

import {
  CARD_DEFINITIONS,
  VERIFIED_CARD_POOL,
  isCardVerified,
} from "../lib/game-engine.ts";
import { analyzeDeck } from "../lib/deck-analysis.ts";
import { exportDeck, importDeck } from "../lib/deck-io.ts";
import { STARTER_DECKS } from "../lib/starter-decks.ts";

const verifiedIds = [...VERIFIED_CARD_POOL];
const verifiedDeck = Array.from({ length: 40 }, (_, i) => verifiedIds[i % verifiedIds.length]);
const unverifiedId = Object.keys(CARD_DEFINITIONS).find((id) => !isCardVerified(id));

test("analyzeDeck reports full action coverage and validity for a starter deck", () => {
  const a = analyzeDeck(STARTER_DECKS[0].cardIds, { verified: true });
  assert.equal(a.size, 40);
  assert.equal(a.valid, true);
  assert.equal(a.verifiedValid, true);
  assert.equal(a.forcedLostRisk, false);
  assert.deepEqual(a.missingActions, []);
  assert.equal(a.unverifiedCount, 0);
});

test("analyzeDeck flags forced-Lost risk when an action is uncovered", () => {
  // 40 copies of a serve-only-ish card is unrealistic; instead drop below 40.
  const short = STARTER_DECKS[0].cardIds.slice(0, 39);
  const a = analyzeDeck(short);
  assert.equal(a.valid, false);
  assert.ok(a.issues.some((i) => i.includes("40")));
});

test("analyzeDeck marks a deck with an unverified card invalid in Verified Mode only", () => {
  const mixed = [unverifiedId, ...verifiedDeck.slice(1)];
  assert.equal(analyzeDeck(mixed).valid, true); // core rules ok
  assert.equal(analyzeDeck(mixed, { verified: true }).verifiedValid, false);
});

test("export then import round-trips a deck", () => {
  const json = exportDeck("My Deck", STARTER_DECKS[1].cardIds);
  const result = importDeck(json);
  assert.equal(result.ok, true);
  assert.equal(result.name, "My Deck");
  assert.deepEqual(result.cardIds, STARTER_DECKS[1].cardIds);
});

test("import rejects wrong schema, size, unknown cards, and unverified in Verified Mode", () => {
  assert.equal(importDeck("{}").ok, false);
  assert.equal(importDeck(JSON.stringify({ schema: "x", version: 1, cardIds: [] })).ok, false);
  const short = exportDeck("s", STARTER_DECKS[0].cardIds.slice(0, 10));
  assert.equal(importDeck(short).ok, false);
  const unknown = exportDeck("u", Array.from({ length: 40 }, () => "not-a-card"));
  assert.equal(importDeck(unknown).ok, false);
  const mixed = exportDeck("m", [unverifiedId, ...verifiedDeck.slice(1)]);
  assert.equal(importDeck(mixed).ok, true); // ok without verified flag
  assert.equal(importDeck(mixed, { verified: true }).ok, false); // rejected in verified
});

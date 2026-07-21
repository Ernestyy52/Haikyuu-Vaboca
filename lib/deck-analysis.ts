// Pure deck diagnostics for the builder. Reads rules from the engine; never
// re-implements them. Powers realtime validation, action-coverage, and
// forced-Lost risk without starting a match.
import {
  CARD_DEFINITIONS,
  MATCH_RULES,
  getCardKind,
  getCharacterStat,
  isCardVerified,
  type CharacterAction,
} from "./game-engine.ts";

const ACTIONS: readonly CharacterAction[] = [
  "serve",
  "block",
  "receive",
  "toss",
  "attack",
];

export interface DeckAnalysis {
  size: number;
  characters: number;
  events: number;
  verifiedCount: number;
  unverifiedCount: number;
  unknownCount: number;
  averagePower: number;
  actionCoverage: Record<CharacterAction, number>;
  missingActions: CharacterAction[];
  forcedLostRisk: boolean;
  valid: boolean;
  verifiedValid: boolean;
  issues: string[];
}

export function analyzeDeck(
  ids: readonly string[],
  options: { verified?: boolean } = {},
): DeckAnalysis {
  const coverage: Record<CharacterAction, number> = {
    serve: 0,
    block: 0,
    receive: 0,
    toss: 0,
    attack: 0,
  };
  let characters = 0;
  let events = 0;
  let verifiedCount = 0;
  let unverifiedCount = 0;
  let unknownCount = 0;
  let powerSum = 0;

  for (const id of ids) {
    const def = CARD_DEFINITIONS[id];
    if (!def) {
      unknownCount += 1;
      continue;
    }
    if (isCardVerified(id)) verifiedCount += 1;
    else unverifiedCount += 1;
    if (getCardKind(def) === "event") {
      events += 1;
      continue;
    }
    characters += 1;
    for (const action of ACTIONS) {
      const stat = getCharacterStat(def, action);
      if (stat !== null) {
        coverage[action] += 1;
        powerSum += stat;
      }
    }
  }

  const missingActions = ACTIONS.filter((action) => coverage[action] === 0);
  const issues: string[] = [];
  if (ids.length !== MATCH_RULES.deckSize) {
    issues.push(`ต้องมี ${MATCH_RULES.deckSize} ใบพอดี (ตอนนี้ ${ids.length})`);
  }
  if (events > MATCH_RULES.eventLimit) {
    issues.push(`อีเวนต์เกิน ${MATCH_RULES.eventLimit} ใบ`);
  }
  if (unknownCount > 0) issues.push(`มีการ์ดที่ไม่รู้จัก ${unknownCount} ใบ`);
  for (const action of missingActions) {
    issues.push(`ไม่มีการ์ดที่เล่นเป็น ${action.toUpperCase()} ได้ (เสี่ยง Lost)`);
  }
  if (options.verified && unverifiedCount > 0) {
    issues.push(`มีการ์ดนอก Verified ${unverifiedCount} ใบ`);
  }

  const valid =
    ids.length === MATCH_RULES.deckSize &&
    events <= MATCH_RULES.eventLimit &&
    unknownCount === 0;

  return {
    size: ids.length,
    characters,
    events,
    verifiedCount,
    unverifiedCount,
    unknownCount,
    averagePower: characters > 0 ? Math.round(powerSum / characters) : 0,
    actionCoverage: coverage,
    missingActions,
    forcedLostRisk: missingActions.length > 0,
    valid,
    verifiedValid: valid && unverifiedCount === 0,
    issues,
  };
}

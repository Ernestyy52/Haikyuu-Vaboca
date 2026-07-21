// Import/export decks as validated JSON. Import is strict: unknown cards, wrong
// size, or (in Verified Mode) unverified cards are rejected with a Thai reason,
// so a broken deck can never enter a match through a file.
import {
  CARD_DEFINITIONS,
  MATCH_RULES,
  getCardKind,
  isCardVerified,
} from "./game-engine.ts";

export const DECK_FILE_SCHEMA = "haikyu-card-arena-deck";
export const DECK_FILE_VERSION = 1;

export interface DeckFile {
  schema: string;
  version: number;
  name: string;
  cardIds: string[];
}

export function exportDeck(name: string, cardIds: readonly string[]): string {
  const file: DeckFile = {
    schema: DECK_FILE_SCHEMA,
    version: DECK_FILE_VERSION,
    name: name.trim() || "เด็คของฉัน",
    cardIds: [...cardIds],
  };
  return JSON.stringify(file, null, 2);
}

export type DeckImportResult =
  | { ok: true; name: string; cardIds: string[] }
  | { ok: false; error: string };

export function importDeck(
  raw: string,
  options: { verified?: boolean } = {},
): DeckImportResult {
  let parsed: Partial<DeckFile>;
  try {
    parsed = JSON.parse(raw) as Partial<DeckFile>;
  } catch {
    return { ok: false, error: "ไฟล์ไม่ใช่ JSON ที่ถูกต้อง" };
  }
  if (parsed.schema !== DECK_FILE_SCHEMA) {
    return { ok: false, error: "ไม่ใช่ไฟล์เด็คของเกมนี้" };
  }
  if (parsed.version !== DECK_FILE_VERSION) {
    return { ok: false, error: "เวอร์ชันไฟล์เด็คไม่รองรับ" };
  }
  if (!Array.isArray(parsed.cardIds)) {
    return { ok: false, error: "ไฟล์เด็คไม่มีรายการการ์ด" };
  }
  if (parsed.cardIds.length !== MATCH_RULES.deckSize) {
    return {
      ok: false,
      error: `เด็คต้องมี ${MATCH_RULES.deckSize} ใบ (พบ ${parsed.cardIds.length})`,
    };
  }

  let events = 0;
  const unverified: string[] = [];
  for (const id of parsed.cardIds) {
    const def = typeof id === "string" ? CARD_DEFINITIONS[id] : undefined;
    if (!def) return { ok: false, error: `พบการ์ดที่ไม่รู้จัก: ${String(id)}` };
    if (getCardKind(def) === "event") events += 1;
    if (options.verified && !isCardVerified(id)) unverified.push(id);
  }
  if (events > MATCH_RULES.eventLimit) {
    return { ok: false, error: `อีเวนต์เกิน ${MATCH_RULES.eventLimit} ใบ` };
  }
  if (unverified.length > 0) {
    return { ok: false, error: `มีการ์ดนอก Verified ${unverified.length} ใบ` };
  }

  const name =
    typeof parsed.name === "string" && parsed.name.trim()
      ? parsed.name.trim().slice(0, 32)
      : "เด็คนำเข้า";
  return { ok: true, name, cardIds: parsed.cardIds };
}

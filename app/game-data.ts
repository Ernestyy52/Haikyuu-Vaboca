import cardsJson from "./data/cards.json";

export type Screen = "home" | "decks" | "play" | "lobby" | "social" | "match";
export type Filter = "all" | "character" | "event";
export type Difficulty = "rookie" | "pro" | "champion";
export type AiStyle = "quick" | "wall" | "serve" | "balance";
export type CardKind = "character" | "event";
export type StatKey = "serve" | "block" | "receive" | "toss" | "attack";

export interface CardStats {
  serve: number | null;
  block: number | null;
  receive: number | null;
  toss: number | null;
  attack: number | null;
}

export interface CardDefinition {
  id: string;
  cardNo: string;
  rulesId: string;
  artCode: string;
  name: string;
  nameJa: string;
  nameRuby: string;
  file: string;
  kind: CardKind;
  officialCategory: "CHARACTER" | "EVENT";
  setCode: string;
  productNameJa: string;
  rarity: string;
  affiliationJa: string;
  position: string | null;
  positionJa: string | null;
  stats: CardStats | null;
  timings: string[];
  timingLabelsThai: string[];
  effectSourceJa: string;
  annotationSourceJa: string;
  effectThai: string;
  annotationThai: string;
  effectPlainThai: string;
  translationStatus: string;
  classification: {
    source: string;
    confidence: number;
    note: string;
  };
  source: {
    sha256: string;
    originalFile: string;
    officialImage: string;
    matchRmse: number;
    matchMargin: number;
  };
  effectSpec?: Record<string, unknown> | null;
}

export interface AiPreset {
  id: AiStyle;
  name: string;
  kicker: string;
  description: string;
  mark: string;
}

export const CARDS = cardsJson as CardDefinition[];
export const CARDS_BY_ID = new Map(CARDS.map((card) => [card.id, card]));
export const DECK_SIZE = 40;
export const EVENT_LIMIT = 8;
export const CATALOG_VERSION = "vobaco-break-2026-07-13";
export const DECK_STORAGE = "haikyu-card-arena-deck-v2";
export const PROFILE_STORAGE = "haikyu-card-arena-profile-v1";
export const PUBLIC_BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

/** Keeps public assets working on a repository-scoped static host such as GitHub Pages. */
export function publicAssetPath(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${PUBLIC_BASE_PATH}${normalized}`;
}

export const PHASE_LABEL: Record<string, string> = {
  chooseDefense: "เลือกบล็อกหรือรับบอล",
  serve: "เสิร์ฟ",
  defense: "เลือกบล็อกหรือรับบอล",
  mulligan: "เปลี่ยนมือเริ่มต้น",
  block: "บล็อก",
  draw: "จั่ว",
  receive: "รับบอล",
  toss: "เซตบอล",
  attack: "โจมตี",
  interval: "พักระหว่างเซต",
  finished: "จบการแข่งขัน",
};

export const AI_PRESETS: AiPreset[] = [
  {
    id: "quick",
    name: "Quick Strike",
    kicker: "สปีดบุก",
    description: "เด็คเซตไว เน้นพลังเซตบอลและโจมตีเพื่อปิดเซตเร็ว",
    mark: "QK",
  },
  {
    id: "wall",
    name: "Iron Wall",
    kicker: "กำแพงเหล็ก",
    description: "รวมตัวบล็อกและตัวรับบอลที่มั่นคงเพื่อหยุดเกมบุก",
    mark: "BL",
  },
  {
    id: "serve",
    name: "Serve Pressure",
    kicker: "เสิร์ฟกดดัน",
    description: "เลือกตัวเสิร์ฟเด่นและอีเวนต์ที่กดจังหวะแรกของคู่แข่ง",
    mark: "SV",
  },
  {
    id: "balance",
    name: "All Court",
    kicker: "สมดุลทุกด้าน",
    description: "มีตัวเลือกครบทุกพื้นที่ เหมาะกับการเรียนรู้กติกา BREAK",
    mark: "AC",
  },
];

const value = (card: CardDefinition, key: StatKey) => card.stats?.[key] ?? -4;

function statValue(card: CardDefinition, style: AiStyle) {
  if (!card.stats) return -100;
  if (style === "quick") return value(card, "attack") * 3 + value(card, "toss") * 2 + value(card, "serve");
  if (style === "wall") return value(card, "block") * 3 + value(card, "receive") * 3 + value(card, "toss");
  if (style === "serve") return value(card, "serve") * 4 + value(card, "attack") + value(card, "receive");
  return (["serve", "block", "receive", "toss", "attack"] as StatKey[])
    .reduce((sum, key) => sum + Math.max(0, value(card, key)), 0);
}

function eventValue(card: CardDefinition, style: AiStyle) {
  const source = `${card.effectSourceJa} ${card.timings.join(" ")}`;
  const weights: Record<AiStyle, RegExp> = {
    quick: /アタック|トス|ドロー|手札/,
    wall: /ブロック|レシーブ|ドロップ|防/,
    serve: /サーブ|デッキ|公開|相手/,
    balance: /ドロー|手札|デッキ|ポイント/,
  };
  return (card.effectSpec ? 50 : 0) + (weights[style].test(source) ? 20 : 0) + card.timings.length;
}

function repeatToSize(ids: string[], size: number) {
  if (!ids.length) return [];
  return Array.from({ length: size }, (_, index) => ids[index % ids.length]);
}

export function buildPresetDeck(style: AiStyle) {
  const characters = CARDS
    .filter((card) => card.kind === "character" && card.stats && Object.values(card.stats).some((stat) => stat !== null))
    .sort((a, b) => statValue(b, style) - statValue(a, style) || a.id.localeCompare(b.id))
    .slice(0, 20);
  const events = CARDS
    .filter((card) => card.kind === "event")
    .sort((a, b) => eventValue(b, style) - eventValue(a, style) || a.id.localeCompare(b.id))
    .slice(0, EVENT_LIMIT);

  return repeatToSize(characters.map((card) => card.id), DECK_SIZE - EVENT_LIMIT)
    .concat(repeatToSize(events.map((card) => card.id), EVENT_LIMIT));
}

export function createDefaultDeck() {
  return buildPresetDeck("balance");
}

export function deckErrors(deck: readonly string[]) {
  const errors: string[] = [];
  if (deck.length !== DECK_SIZE) errors.push(`เด็คต้องมี ${DECK_SIZE} ใบ`);
  const missing = deck.filter((id) => !CARDS_BY_ID.has(id));
  if (missing.length) errors.push(`พบการ์ดที่ไม่มีในแคตตาล็อก ${missing.length} ใบ`);
  const events = deck.filter((id) => CARDS_BY_ID.get(id)?.kind === "event").length;
  if (events > EVENT_LIMIT) errors.push(`การ์ดอีเวนต์มีได้ไม่เกิน ${EVENT_LIMIT} ใบ`);
  return errors;
}

export function cardForInstance(
  instance: { cardId?: string; id?: string } | null | undefined,
) {
  if (!instance) return undefined;
  return CARDS_BY_ID.get(instance.cardId || instance.id || "");
}

export function totalFor(card: CardDefinition | undefined) {
  if (!card?.stats) return 0;
  return Object.values(card.stats).reduce<number>((sum, stat) => sum + (stat ?? 0), 0);
}

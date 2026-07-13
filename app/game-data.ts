import cardsJson from "./data/cards.json";

export type Screen = "home" | "decks" | "play" | "lobby" | "match";
export type Filter = "all" | "player" | "tactic";
export type Difficulty = "rookie" | "pro" | "champion";
export type AiStyle = "quick" | "wall" | "serve" | "balance";

export interface CardDefinition {
  id: string;
  name: string;
  nameJp: string;
  legacyName: string;
  file: string;
  type: "player" | "tactic";
  stats: {
    position: string;
    roleThai: string;
    serve: number;
    receive: number;
    set: number;
    attack: number;
    block: number;
    canServe: boolean;
  } | null;
  copies: number;
  effectThai: string;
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
export const DECK_SIZE = 24;
export const DECK_STORAGE = "haikyu-card-arena-deck-v1";
export const PROFILE_STORAGE = "haikyu-card-arena-profile-v1";

export const PHASE_LABEL: Record<string, string> = {
  serve: "เสิร์ฟ",
  receive: "รับบอล",
  set: "เซตบอล",
  attack: "โจมตี",
  block: "บล็อก",
  finished: "จบการแข่งขัน",
};

export const AI_PRESETS: AiPreset[] = [
  {
    id: "quick",
    name: "Quick Strike",
    kicker: "สปีดบุก",
    description: "เซตบอลไว เน้นพลังโจมตีและการจบแต้มในครั้งเดียว",
    mark: "QK",
  },
  {
    id: "wall",
    name: "Iron Wall",
    kicker: "กำแพงเหล็ก",
    description: "รับบอลเหนียว บล็อกหนัก บีบให้คู่แข่งเล่นแรลลี่ยาว",
    mark: "BL",
  },
  {
    id: "serve",
    name: "Serve Pressure",
    kicker: "เสิร์ฟกดดัน",
    description: "เสิร์ฟแรงและโจมตีต่อเนื่องเพื่อคุมจังหวะตั้งแต่ต้น",
    mark: "SV",
  },
  {
    id: "balance",
    name: "All Court",
    kicker: "สมดุลทุกด้าน",
    description: "พร้อมปรับแผนตามมือ เหมาะสำหรับเกมที่คาดเดายาก",
    mark: "AC",
  },
];

function statValue(card: CardDefinition, style: AiStyle) {
  if (!card.stats) return 0;
  if (style === "quick") return card.stats.attack * 2 + card.stats.set + card.stats.serve;
  if (style === "wall") return card.stats.block * 2 + card.stats.receive * 2 + card.stats.set;
  if (style === "serve") return card.stats.serve * 2 + card.stats.attack + card.stats.receive;
  return card.stats.serve + card.stats.receive + card.stats.set +
    card.stats.attack + card.stats.block;
}

export function buildPresetDeck(style: AiStyle) {
  const players = CARDS.filter((card) => card.type === "player")
    .sort((a, b) => statValue(b, style) - statValue(a, style))
    .slice(0, 10);
  const tactics: Record<AiStyle, string[]> = {
    quick: ["kara_12", "riva_16", "kara_17", "riva_19"],
    wall: ["kara_18", "riva_12", "kara_16", "riva_18"],
    serve: ["kara_13", "riva_14", "kara_12", "riva_16"],
    balance: ["kara_14", "riva_15", "kara_19", "riva_17"],
  };
  return players.flatMap((card) => [card.id, card.id]).concat(tactics[style]);
}

export function createDefaultDeck() {
  return buildPresetDeck("balance");
}

export function cardForInstance(
  instance: { cardId?: string; id?: string } | null | undefined
) {
  if (!instance) return undefined;
  return CARDS_BY_ID.get(instance.cardId || instance.id || "");
}

export function totalFor(card: CardDefinition | undefined) {
  if (!card?.stats) return 0;
  return card.stats.serve + card.stats.receive + card.stats.set +
    card.stats.attack + card.stats.block;
}

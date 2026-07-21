// Curated starter decks built entirely from the Verified Card Pool (pure-stat
// characters). Each deck guarantees at least five cards capable of every action
// (serve/receive/toss/attack/block) so it can never dead-end into a forced Lost,
// then leans into its archetype stat. Decks are deterministic (sorted picks with
// a stable id tie-break) so they are reproducible and testable.
import {
  CARD_DEFINITIONS,
  VERIFIED_CARD_POOL,
  getCharacterStat,
  type CardDefinition,
  type CharacterAction,
} from "./game-engine.ts";

export interface StarterDeck {
  id: string;
  name: string;
  nameThai: string;
  description: string;
  emphasis: CharacterAction;
  playstyle: string;
  difficulty: "ง่าย" | "ปานกลาง" | "ยาก";
  cardIds: string[];
}

const ACTIONS: readonly CharacterAction[] = [
  "serve",
  "block",
  "receive",
  "toss",
  "attack",
];
const DECK_SIZE = 40;
const PER_ACTION = 5; // 5 actions * 5 = 25 guaranteed, then 15 emphasis cards.

const VERIFIED: CardDefinition[] = [...VERIFIED_CARD_POOL]
  .map((id) => CARD_DEFINITIONS[id])
  .filter((def): def is CardDefinition => Boolean(def));

// Verified cards playable as `action`, strongest first, stable tie-break by id.
function rankedFor(action: CharacterAction): string[] {
  return VERIFIED.filter((def) => getCharacterStat(def, action) !== null)
    .sort(
      (a, b) =>
        (getCharacterStat(b, action) ?? 0) - (getCharacterStat(a, action) ?? 0) ||
        a.id.localeCompare(b.id),
    )
    .map((def) => def.id);
}

function buildDeck(emphasis: CharacterAction): string[] {
  const cardIds: string[] = [];
  // Guarantee coverage of every action.
  for (const action of ACTIONS) {
    const ranked = rankedFor(action);
    for (let i = 0; i < PER_ACTION && ranked.length > 0; i += 1) {
      cardIds.push(ranked[i % ranked.length]);
    }
  }
  // Fill the rest leaning into the archetype stat.
  const emphasisRanked = rankedFor(emphasis);
  let index = 0;
  while (cardIds.length < DECK_SIZE && emphasisRanked.length > 0) {
    cardIds.push(emphasisRanked[index % emphasisRanked.length]);
    index += 1;
  }
  return cardIds.slice(0, DECK_SIZE);
}

interface StarterSpec {
  id: string;
  name: string;
  nameThai: string;
  description: string;
  emphasis: CharacterAction;
  playstyle: string;
  difficulty: StarterDeck["difficulty"];
}

const SPECS: StarterSpec[] = [
  {
    id: "all-court",
    name: "All Court",
    nameThai: "ออลคอร์ท",
    description: "เด็คสมดุลทุกจังหวะ เหมาะกับผู้เริ่มต้น",
    emphasis: "attack",
    playstyle: "รอบด้าน เล่นได้ทุกสถานการณ์",
    difficulty: "ง่าย",
  },
  {
    id: "serve-pressure",
    name: "Serve Pressure",
    nameThai: "เสิร์ฟกดดัน",
    description: "เน้นเสิร์ฟแรงเปิดเกมบีบคู่แข่งตั้งแต่ลูกแรก",
    emphasis: "serve",
    playstyle: "รุกเชิงเสิร์ฟ เปิดเกมได้เปรียบ",
    difficulty: "ปานกลาง",
  },
  {
    id: "receive-wall",
    name: "Receive Wall",
    nameThai: "กำแพงรับ",
    description: "รับหนักแน่น พลิกเกมจากการตั้งรับ",
    emphasis: "receive",
    playstyle: "ตั้งรับสวนกลับ อึดและปลอดภัย",
    difficulty: "ง่าย",
  },
  {
    id: "attack-rush",
    name: "Attack Rush",
    nameThai: "บุกดุดัน",
    description: "อัดพลังบุกสูงสุด จบแต้มเร็ว",
    emphasis: "attack",
    playstyle: "บุกเร็ว แลกหมัด",
    difficulty: "ปานกลาง",
  },
  {
    id: "block-fortress",
    name: "Block Fortress",
    nameThai: "ป้อมบล็อก",
    description: "รวมบล็อกหลายใบดับแรงบุกแล้วสวน",
    emphasis: "block",
    playstyle: "บล็อกเป็นทีมแล้วเปลี่ยนเป็นฝ่ายบุก",
    difficulty: "ยาก",
  },
  {
    id: "toss-control",
    name: "Toss Control",
    nameThai: "คุมจังหวะเซ็ต",
    description: "คุมเกมด้วยตัวเซ็ต ต่อบอลบุกได้ต่อเนื่อง",
    emphasis: "toss",
    playstyle: "คุมจังหวะ ต่อบอลบุกแม่นยำ",
    difficulty: "ยาก",
  },
];

export const STARTER_DECKS: readonly StarterDeck[] = Object.freeze(
  SPECS.map((spec) => ({
    ...spec,
    cardIds: buildDeck(spec.emphasis),
  })),
);

export function getStarterDeck(id: string): StarterDeck | undefined {
  return STARTER_DECKS.find((deck) => deck.id === id);
}

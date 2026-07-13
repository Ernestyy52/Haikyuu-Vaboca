import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, "..");
const sourcePath = path.resolve(
  process.argv[2] ?? "C:/Users/MONSTER/Downloads/game.html",
);
const cardsDirectory = path.join(projectRoot, "public", "cards");
const dataPath = path.join(projectRoot, "app", "data", "cards.json");

const CARD_IDENTITY = [
  { id: "kara_00", name: "Yamamoto Taketora", nameJp: "山本 猛虎", slug: "yamamoto-taketora" },
  { id: "kara_01", name: "Miya Atsumu", nameJp: "宮 侑", slug: "miya-atsumu" },
  { id: "kara_02", name: "Haiba Lev", nameJp: "灰羽 リエーフ", slug: "haiba-lev" },
  { id: "kara_03", name: "Kuroo Tetsurou", nameJp: "黒尾 鉄朗", slug: "kuroo-tetsurou" },
  { id: "kara_04", name: "Yahaba Shigeru", nameJp: "矢巾 秀", slug: "yahaba-shigeru" },
  { id: "kara_05", name: "Shibayama Yuuki", nameJp: "芝山 優生", slug: "shibayama-yuuki" },
  { id: "kara_06", name: "Semi Eita", nameJp: "瀬見 英太", slug: "semi-eita" },
  { id: "kara_07", name: "Ojiro Aran", nameJp: "尾白 アラン", slug: "ojiro-aran" },
  { id: "kara_08", name: "Tanaka Ryunosuke", nameJp: "田中 龍之介", slug: "tanaka-ryunosuke" },
  { id: "kara_09", name: "Yamagata Hayato", nameJp: "山形 隼人", slug: "yamagata-hayato" },
  { id: "kara_10", name: "Kai Nobuyuki", nameJp: "海 信行", slug: "kai-nobuyuki" },
  { id: "kara_11", name: "Ohira Reon", nameJp: "大平 獅音", slug: "ohira-reon" },
  { id: "kara_12", name: "Kozume Kenma", nameJp: "孤爪 研磨", slug: "kozume-kenma" },
  { id: "kara_13", name: "Numai Kazuma", nameJp: "沼井 和馬", slug: "numai-kazuma" },
  { id: "kara_14", name: "Koganegawa Kanji", nameJp: "黄金川 貫至", slug: "koganegawa-kanji" },
  { id: "kara_15", name: "Watari Shinji", nameJp: "渡 親治", slug: "watari-shinji" },
  { id: "kara_16", name: "Fukunaga Shouhei", nameJp: "福永 招平", slug: "fukunaga-shouhei" },
  { id: "kara_17", name: "Nishinoya Yuu", nameJp: "西谷 夕", slug: "nishinoya-yuu" },
  { id: "kara_18", name: "Inuoka Sou", nameJp: "犬岡 走", slug: "inuoka-sou" },
  { id: "kara_19", name: "Yamiji Takeyuki", nameJp: "闇路 建行", slug: "yamiji-takeyuki" },
  { id: "riva_00", name: "Inuoka Sou", nameJp: "犬岡 走", slug: "inuoka-sou" },
  { id: "riva_01", name: "Yaku Morisuke", nameJp: "夜久 衛輔", slug: "yaku-morisuke" },
  { id: "riva_02", name: "Kuroo Tetsurou", nameJp: "黒尾 鉄朗", slug: "kuroo-tetsurou" },
  { id: "riva_03", name: "Kuroo Tetsurou", nameJp: "黒尾 鉄朗", slug: "kuroo-tetsurou" },
  { id: "riva_04", name: "Inuoka Sou", nameJp: "犬岡 走", slug: "inuoka-sou" },
  { id: "riva_05", name: "Teshiro Tamahiko", nameJp: "手白 球彦", slug: "teshiro-tamahiko" },
  { id: "riva_06", name: "Inuoka Sou", nameJp: "犬岡 走", slug: "inuoka-sou" },
  { id: "riva_07", name: "Haiba Lev", nameJp: "灰羽 リエーフ", slug: "haiba-lev" },
  { id: "riva_08", name: "Akaashi Keiji", nameJp: "赤葦 京治", slug: "akaashi-keiji" },
  { id: "riva_09", name: "Teshiro Tamahiko", nameJp: "手白 球彦", slug: "teshiro-tamahiko" },
  { id: "riva_10", name: "Yaku Morisuke", nameJp: "夜久 衛輔", slug: "yaku-morisuke" },
  { id: "riva_11", name: "Tendou Satori", nameJp: "天童 覚", slug: "tendou-satori" },
  { id: "riva_12", name: "Kai Nobuyuki", nameJp: "海 信行", slug: "kai-nobuyuki" },
  { id: "riva_13", name: "Kyoutani Kentarou", nameJp: "京谷 賢太郎", slug: "kyoutani-kentarou" },
  { id: "riva_14", name: "Towada Yoshiki", nameJp: "十和田 良樹", slug: "towada-yoshiki" },
  { id: "riva_15", name: "Haiba Lev", nameJp: "灰羽 リエーフ", slug: "haiba-lev" },
  { id: "riva_16", name: "Obara Yutaka", nameJp: "小原 豊", slug: "obara-yutaka" },
  { id: "riva_17", name: "Yamamoto Taketora", nameJp: "山本 猛虎", slug: "yamamoto-taketora" },
  {
    id: "riva_18",
    name: 'Kore ga "Tsunagu" to Iu Koto da',
    nameJp: "これが“繋ぐ”ということだ",
    slug: "kore-ga-tsunagu-to-iu-koto-da",
  },
  { id: "riva_19", name: "Tendou Satori", nameJp: "天童 覚", slug: "tendou-satori" },
];

const EFFECT_THAI = {
  kara_00: "หลังการโจมตีนี้ชนะ: จั่วการ์ด 1 ใบ",
  kara_01: "เมื่อใช้ใบนี้เซตบอล: เพิ่มพลังโจมตีครั้งนี้เท่ากับค่าเซตของใบนี้",
  kara_02: "เมื่อใช้ใบนี้เซตบอล: จั่วการ์ด 1 ใบ",
  kara_03: "เมื่อใช้ใบนี้รับบอล: พลังรับ +1",
  kara_04: "ถ้าทีมกำลังตามหลัง เมื่อใช้ใบนี้โจมตี: พลังโจมตี +1",
  kara_05: "เมื่อใช้ใบนี้รับบอล: พลังรับ +2",
  kara_06: "ถ้าทีมกำลังตามหลัง เมื่อใช้ใบนี้โจมตี: พลังโจมตี +2",
  kara_07: "เมื่อใช้ใบนี้บล็อก: พลังบล็อกรวม +1",
  kara_08: "เมื่อใช้ใบนี้เสิร์ฟ: พลังเสิร์ฟ +1",
  kara_09: "เมื่อใช้ใบนี้รับบอล: จั่วการ์ด 1 ใบ",
  kara_10: "เมื่อเล่นใบนี้: จั่วการ์ด 1 ใบ",
  kara_11: "เมื่อเล่นใบนี้: นำการ์ด 1 ใบจากกองทิ้งขึ้นมือ",
  kara_12: "การโจมตีครั้งนี้: พลังโจมตี +3",
  kara_13: "จั่วการ์ด 1 ใบ",
  kara_14: "จั่วการ์ด 2 ใบ แล้วเลือกทิ้งการ์ดจากมือ 1 ใบ",
  kara_15: "การรับบอลครั้งนี้: พลังรับ +2",
  kara_16: "การรับบอลครั้งนี้: พลังรับ +4",
  kara_17: "การโจมตีหรือบล็อกครั้งนี้: พลัง +3",
  kara_18: "การบล็อกครั้งนี้: พลังบล็อกรวม +4",
  kara_19: "จั่วการ์ด 1 ใบ",
  riva_00: "เมื่อใช้ใบนี้บล็อก: พลังบล็อกรวม +1",
  riva_01: "เมื่อใช้ใบนี้เซตบอล: จั่วการ์ด 1 ใบ",
  riva_02: "เมื่อใช้ใบนี้รับบอล: พลังรับ +2",
  riva_03: "เมื่อใช้ใบนี้โจมตี: พลังโจมตี +2",
  riva_04: "ถ้าทีมกำลังตามหลัง เมื่อใช้ใบนี้โจมตี: พลังโจมตี +1",
  riva_05: "ฝ่ายตรงข้ามจะไม่เห็นการ์ดใบนี้จนกว่าจะเปิดใช้",
  riva_06: "ถ้าทีมกำลังตามหลัง เมื่อเล่นใบนี้: จั่วการ์ด 1 ใบ",
  riva_07: "เมื่อใช้ใบนี้รับบอล: พลังรับ +1",
  riva_08: "เมื่อใช้ใบนี้บล็อก: พลังบล็อกรวม +1",
  riva_09: "เมื่อเล่นใบนี้: จั่วการ์ด 1 ใบ",
  riva_10: "เมื่อเล่นใบนี้: นำการ์ด 1 ใบจากกองทิ้งขึ้นมือ",
  riva_11: "ถ้าทีมกำลังตามหลัง เมื่อใช้ใบนี้โจมตี: พลังโจมตี +1",
  riva_12: "การบล็อกครั้งนี้: พลังบล็อกรวม +4",
  riva_13: "สุ่มทิ้งการ์ด 1 ใบจากมือฝ่ายตรงข้าม",
  riva_14: "จั่วการ์ด 1 ใบ",
  riva_15: "จั่วการ์ด 2 ใบ แล้วเลือกทิ้งการ์ดจากมือ 1 ใบ",
  riva_16: "การโจมตีครั้งนี้: พลังโจมตี +3",
  riva_17: "การรับบอลครั้งนี้: พลังรับ +2",
  riva_18: "การรับบอลครั้งนี้: พลังรับ +4",
  riva_19: "การโจมตีหรือบล็อกครั้งนี้: พลัง +3",
};

function extractJsonAssignment(source, variableName) {
  const marker = `window.${variableName}`;
  const markerIndex = source.indexOf(marker);
  if (markerIndex === -1) {
    throw new Error(`ไม่พบ ${marker} ในไฟล์ต้นฉบับ`);
  }

  const assignmentIndex = source.indexOf("=", markerIndex + marker.length);
  if (assignmentIndex === -1) {
    throw new Error(`ไม่พบเครื่องหมาย = หลัง ${marker}`);
  }

  let start = assignmentIndex + 1;
  while (/\s/.test(source[start])) start += 1;
  const opening = source[start];
  const closing = opening === "[" ? "]" : opening === "{" ? "}" : null;
  if (!closing) {
    throw new Error(`${marker} ไม่ได้เริ่มด้วย JSON array/object`);
  }

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const character = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') inString = false;
      continue;
    }

    if (character === '"') {
      inString = true;
      continue;
    }
    if (character === opening) depth += 1;
    if (character === closing) depth -= 1;
    if (depth === 0) return JSON.parse(source.slice(start, index + 1));
  }

  throw new Error(`อ่าน JSON ของ ${marker} ไม่ครบ`);
}

function makeStats(card) {
  if (card.type_ !== "player") return null;
  return {
    position: card.pos,
    roleThai: card.role,
    serve: card.serve,
    receive: card.receive,
    set: card.toss,
    attack: card.attack,
    block: card.block,
    canServe: card.hasServe,
  };
}

const source = await readFile(sourcePath, "utf8");
const legacyCards = extractJsonAssignment(source, "CARD_META");
const embeddedImages = extractJsonAssignment(source, "CARD_IMG");
const legacyById = new Map(legacyCards.map((card) => [card.id, card]));

if (CARD_IDENTITY.length !== 40) {
  throw new Error(`identity mapping ต้องมี 40 รายการ แต่พบ ${CARD_IDENTITY.length}`);
}
if (new Set(CARD_IDENTITY.map(({ id }) => id)).size !== CARD_IDENTITY.length) {
  throw new Error("identity mapping มี id ซ้ำ");
}

await mkdir(cardsDirectory, { recursive: true });
await mkdir(path.dirname(dataPath), { recursive: true });

const cards = [];
for (const identity of CARD_IDENTITY) {
  const legacy = legacyById.get(identity.id);
  const encodedImage = embeddedImages[identity.id];
  if (!legacy) throw new Error(`ไม่พบ metadata ของ ${identity.id}`);
  if (!encodedImage) throw new Error(`ไม่พบรูปของ ${identity.id}`);
  if (!EFFECT_THAI[identity.id]) throw new Error(`ไม่พบ effectThai ของ ${identity.id}`);

  const fileName = `${identity.slug}--${identity.id.replace("_", "-")}.jpg`;
  const imageBytes = Buffer.from(
    encodedImage.replace(/^data:image\/jpeg;base64,/, ""),
    "base64",
  );
  if (
    imageBytes.length < 4 ||
    imageBytes[0] !== 0xff ||
    imageBytes[1] !== 0xd8 ||
    imageBytes[2] !== 0xff
  ) {
    throw new Error(`${identity.id} ไม่ใช่ JPEG ที่สมบูรณ์`);
  }

  await writeFile(path.join(cardsDirectory, fileName), imageBytes);
  cards.push({
    id: identity.id,
    name: identity.name,
    nameJp: identity.nameJp,
    legacyName: legacy.name,
    file: `/cards/${fileName}`,
    type: legacy.type_,
    stats: makeStats(legacy),
    copies: legacy.copies,
    effectThai: EFFECT_THAI[identity.id],
  });
}

if (cards.length !== 40) {
  throw new Error(`ต้อง export 40 ใบ แต่ได้ ${cards.length}`);
}

await writeFile(dataPath, `${JSON.stringify(cards, null, 2)}\n`, "utf8");

console.log(`อ่านจาก: ${sourcePath}`);
console.log(`ส่งออกรูป JPEG: ${cards.length} ใบ -> ${cardsDirectory}`);
console.log(`สร้างข้อมูล: ${dataPath}`);

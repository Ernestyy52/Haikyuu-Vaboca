# RULE_DECISIONS

บันทึกการตัดสินใจด้านกติกา พร้อมแหล่งที่มา สำหรับ Haikyu!! Vobaca!! BREAK engine
ทุกการตัดสินอ้างอิงลำดับ Source of Truth:

> Comprehensive Rules > Official Q&A / Card Rulings > Rule Sheet > Beginner Guide > Repo docs > โค้ดปัจจุบัน

**เอกสารกติกาหลักที่ใช้:** 総合ルール ver.1.05 (2026/07/17) — [`docs/reference/rules_general_v1.05.pdf`](reference/rules_general_v1.05.pdf)

---

## D-1. โครงสร้างเทิร์นและ "ターンプレイヤー = ฝ่ายรับ"

- **แหล่ง:** §5-1, §5-2-2, §5-2-3
- **คำตัดสิน:** แต่ละเซตเริ่มด้วยเทิร์นของผู้มีสิทธิ์เสิร์ฟ (Serve→End). เทิร์นถัดๆ ไป
  **ターンプレイヤー (turn player) คือฝ่ายที่กำลังรับบอล** และเลือกใน Start Phase ว่าจะ
  Block (Start→Block→End, 3 เฟส) หรือ Receive (Start→Draw→Receive→Toss→Attack→End, 6 เฟส)
- **ผลต่อโค้ด:** ต้องเลิกใช้ `defense` เฟสรวม แล้วเพิ่ม `start` และ `end` เฟส

## D-2. Serve권 (สิทธิ์เสิร์ฟเริ่มต้น)

- **แหล่ง:** §4-2-1-2
- **คำตัดสิน:** สุ่มผู้เล่น 1 คน → ผู้เล่นคนนั้น **เลือก**ว่าจะถือสิทธิ์เสิร์ฟหรือสละให้คู่แข่ง
  (ไม่ใช่แค่สุ่มแล้วกำหนดตายตัว) → ต้องมี command `chooseInitialServer`
- **Single Player:** ต้องมี UI ให้ผู้เล่นเลือก (หรือ AI เลือกถ้าผู้ชนะสุ่มเป็น AI)

## D-3. Mulligan

- **แหล่ง:** §4-2-1-4, §4-2-1-4-1
- **คำตัดสิน:** จั่ว 6 → เริ่มจากผู้มีสิทธิ์เสิร์ฟ แต่ละคน **ทำได้ครั้งเดียว**:
  คืนกี่ใบก็ได้ (0..n) เข้าเด็ค → shuffle → จั่วกลับจนมือครบ 6

## D-4. ข้อจำกัดชื่อ Character (登場)

- **แหล่ง:** §1-4-5-4-1
- **คำตัดสิน (เฉพาะคู่ที่ระบุ ไม่ใช่ chain):**
  - Toss char: **ห้ามชื่อ (カード名) ซ้ำกับ Receive char**
  - Attack char: **ห้ามชื่อซ้ำกับ Toss char**
  - Block area: **ห้ามชื่อซ้ำกันภายในโซน** (2 ใบขึ้นไปชื่อเดียวกันไม่ได้)
  - **หมายเหตุ:** Attack กับ Receive **ไม่ถูกจำกัด** (ชื่อซ้ำกันได้) — สำคัญสำหรับ test
- ใช้ `カード名` (Card Name §2-6) เป็น key ไม่ใช่ cardNo/UID/ชื่อไฟล์

## D-5. Center / Side Blocker

- **แหล่ง:** §3-6-3-1, §1-4-5-4-1, §1-4-5-4-2, §5-7⑦, §8-6-6
- **คำตัดสิน:**
  - ลง Block 1–3 ใบ. ในจำนวนที่ลง **1 ใบต้องเป็น Center Blocker — ผู้เล่นเลือกเองว่าใบไหน**
    (ไม่ผูกกับ Position "Middle Blocker"; spec C5 สมมุติผิด — ยึดกติกา)
  - ที่เหลือเป็น Side Blocker
  - ถ้ามีเอฟเฟกต์ทำให้ลง Center ไม่ได้ → ลงได้ ≤ 2 ใบ ทั้งหมดเป็น Side
  - Center Blocker วางซ้อนบนสุดของ center place; Side วางแยกไม่ซ้อน
  - **เมื่อจบ Block Phase: ย้าย Side Blocker ทั้งหมดไป Drop Area** (§5-7⑦); Center **คงอยู่**

## D-6. Guts (§8-3)

- **แหล่ง:** §8-3-1-1, §1-4-5 (นิยาม登場), §1-4-8 (จ่าย Guts)
- **คำตัดสิน:** เมื่อวาง Character ทับ Character เดิมในโซนเดียวกัน → การ์ดเดิม **กลายเป็น Guts** (ซ้อนใต้)
  ไม่ทิ้งลง discard (โค้ดปัจจุบันทิ้ง = ผิด §8-3-1-1)
  - จ่าย "N ガッツ" = ย้าย Guts N ใบจากใต้การ์ดนั้นไป Drop Area (§1-4-8)
  - continuous effect ที่ให้ตอนเป็น Character **ไม่สืบทอด**ไปการ์ดที่วางทับ (§8-3-1-2)
- **ผลต่อโครงสร้าง:** ต้องมี `CourtStack { area, character: CardInstance|null, guts: CardInstance[] }`
  แทน `gutsCount` เพื่อรักษา UID และลำดับ (card conservation)

## D-7. Offense / Defense Point

- **แหล่ง:** §5-17, §5-18, §5-15-3
- **คำตัดสิน:**
  - Serve offense = servePoint + mods (§5-17-3)
  - Block offense = **0** + mods (§5-17-4) → Block return เริ่มที่ 0 (ยืนยัน spec C5)
  - Attack offense = tossPoint + attackPoint + mods (§5-17-5)
  - Block defense = Σ blockPoint ของ block char ทั้งหมด + mods (§5-18-3)
  - Receive defense = receivePoint + mods (§5-18-4)
  - **สำเร็จเมื่อ defense ≥ offense** (fail เมื่อ defense < offense, §5-15-3)
  - หลังคำนวณ offense/defense จะ **แยกจากพารามิเตอร์ต้นทาง** (§5-17-7, §5-18-6) — snapshot ค่าไว้

## D-8. Power Clamp (ค่าติดลบ) — **RESOLVED ✅**

- **แหล่ง:** กติกาแปลไทยทางการ v1.00 §2-7-3, §2-8-3, §2-9-3 (และ toss/attack):
  "ค่าพลังเมื่อถูกบวกหรือลบด้วยเอฟเฟกต์ **อาจเป็นค่าติดลบได้**"
- **คำตัดสิน:** **ยกเลิก clamp `Math.max(0, …)`** — ค่าพลังติดลบได้หลังโดน modifier
  (ค่า base ยังไม่ติดลบ; เฉพาะ modifier ที่ทำให้ติดลบ), เปรียบเทียบใช้ `>=`
- **Implemented:** ลบ clamp ใน `playCharacterAction`, `addPowerModifier`, `finishBlock`

## D-9. Win / Loss Condition

- **แหล่ง:** §0-1-3-1-1, §5-3③, §4-2-1-5
- **คำตัดสิน:** เริ่มมี Set Card 2 ใบ. แพ้แมตช์เมื่อ **ประกาศ Lost ขณะ Set Area = 0 ใบ**
  ผู้แพ้เซตหยิบ Set Card 1 ใบเข้ามือใน Interval (ถ้ายังมี). ต้องผูกกับ **โซน Set Area จริง** ไม่ใช่ counter

## D-10. Event Timing

- **แหล่ง:** §1-4-6-2, §2-12, §5-14
- **คำตัดสิน:** Event เล่นได้เฉพาะใน **Free Step** ของเฟสที่ play-timing icon อนุญาต
  (Free Step เกิดหลัง登場ステップ/ドローステップ เท่านั้น §5-14-2); เล่นได้หลายใบต่อ Free Step

## D-11. Deck Exhaustion / Hand > 6 — **OPEN (ต้อง Q&A)**

- ยังไม่พบข้อความชัดใน v1.05 → **ไม่เดา**; คงพฤติกรรมปลอดภัยและบันทึกใน KNOWN_LIMITATIONS
  จนกว่าจะยืนยันจาก Q&A/Rule Sheet

## D-12. Serve/Block-Return ห้าม Block — **RESOLVED ✅ (ยืนยันจากทางการ)**

- **แหล่ง:** กติกาฉบับแปลไทยทางการ v1.00 §5-6-2 ②:
  "เทิร์นเพลเยอร์เลือก…จะเข้า 'เฟสบล็อก' หรือ 'เฟสรับบอล'
  **(สามารถเลือกบล๊อกได้เมื่อคู่แข่งโจมตีมาเท่านั้น)**"
- **คำตัดสิน:** เลือก Block ได้ **เฉพาะเมื่อ Incoming Ball มาจาก Attack** เท่านั้น
  - Serve → ต้อง Receive (บล็อกไม่ได้)
  - Block Return (offense อิงจาก 0, §5-17-4) → มาจาก block ไม่ใช่ attack → ต้อง Receive
  - Attack → เลือก Receive หรือ Block ได้
- **Implemented:** เพิ่ม `PendingPower.ballOrigin: "serve"|"attack"|"block"` set ตอนคำนวณ offense
  (serve/attack/block-success), gate ใน `getLegalCommands`, `chooseDefense`, AI (`chooseAiDefense`)
  และ UI (`MatchScreen` ซ่อนปุ่ม Block). spec C2 + tests #7/#9 ถูกต้อง

---

## แหล่งข้อมูลเพิ่มเติม
- **กติกาฉบับแปลไทยทางการ v1.00** (23/10/2025) — ผู้ใช้ให้มาผ่าน Google Doc; ใช้ยืนยัน D-12
  และ cross-check โครงสร้างเฟส/สูตร offense-defense/เงื่อนไขแพ้ ทั้งหมดตรงกับ JP v1.05

## Log
- 2026-07-22 — สร้างเอกสาร, อ่าน Comprehensive Rules v1.05 ครบส่วนโครงสร้างเกม (§0–§9), บันทึก open questions D-11/D-12
- 2026-07-22 — **Resolved D-12** จากกติกาแปลไทยทางการ v1.00 §5-6-2: Block เลือกได้เฉพาะเมื่อบอลมาจาก
  Attack — implement `ballOrigin` + gate engine/AI/UI + tests (serve/block-return บล็อกไม่ได้)
- 2026-07-22 — **Implemented D-4** (Character-name entrance restriction §1-4-5-4-1) ใน
  `lib/game-engine.ts` (`violatesEntranceNameRestriction`), keyed on Card Name ผ่าน
  `CARD_DEFINITIONS` (ไม่ใช่ UID/ชื่อไฟล์). บังคับใน `getCardPlayModes`, `playCharacterAction`,
  และ `hasLegalCharacterAction`. เพิ่มเทสต์ยืนยันว่า rule ทำงานจริง (ไม่ใช่ no-op) +
  ยืนยัน Attack ใช้ชื่อซ้ำ Receive ได้. sim 1000 matches, typecheck, lint ผ่าน

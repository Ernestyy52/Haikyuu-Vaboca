# OFFICIAL_RULE_GAP_REPORT

รายงานช่องว่างระหว่างเอนจินปัจจุบันกับกติกาทางการของ **ハイキュー!!バボカ!!BREAK**
(Haikyu!! Vobaca!! BREAK)

- **Source of Truth (rules):** 総合ルール ver.1.05 (Comprehensive Rules), 最終更新 2026/07/17
  สำเนาเก็บไว้ที่ [`docs/reference/rules_general_v1.05.pdf`](reference/rules_general_v1.05.pdf)
  (ดาวน์โหลดจาก takaratomy.co.jp/products/haikyuvobacabreak/rules/pdf/rules_general_v1.05.pdf)
- **Source of Truth (court visual):** `docs/reference/vobaca-break-playmat-reference.png` (จะเพิ่มโดยผู้ใช้ — ใช้สำหรับ Section D/I เท่านั้น)
- **ยังไม่ได้ตรวจในรอบนี้:** Official Q&A / Card Rulings, Rule Sheet, Floor Rules, Beginner Guide
  (เป็น PDF/หน้าเว็บที่ต้องดึงเพิ่ม — ดู "ประเด็นที่ยังต้อง Official Ruling" ด้านล่าง)
- อ้างอิงพฤติกรรมปัจจุบันจาก [`lib/game-engine.ts`](../lib/game-engine.ts) (ruleset `break-official-2026-07-15.2`),
  [`docs/CORE_STATE_MACHINE.md`](CORE_STATE_MACHINE.md)

> การอ้างอิงกติกาใช้เลขข้อจาก Comprehensive Rules v1.05 (เช่น §5-2-3, §8-3-1-1)
> ทุกข้ออ้างอิงตรวจสอบย้อนกลับได้จากไฟล์ PDF ที่แนบ

---

## 0. สรุปช่องว่างสำคัญที่สุด (Executive Summary)

1. **โครงสร้างเทิร์น/เฟสผิดจากทางการ** — เอนจินปัจจุบันมี
   `GamePhase = serve | receive | toss | attack | block | draw | defense | finished`
   ไม่มี **Start Phase / End Phase / Interval** และยุบการเลือก block-vs-receive ไว้ใน `defense` เฟสเดียว
   ทางการ (§5-2, §5-6) กำหนดว่า **ターンプレイヤาคือฝ่ายรับ** และเลือก block/receive ใน **Start Phase**
   แล้วแตกเป็น 2 หรือ 6 เฟส
2. **ไม่มีระบบ Guts จริง** — §8-3-1-1 ระบุว่า "การ์ดที่เคยเป็นキャラ (Character) จะกลายเป็นガッツ (Guts)"
   เมื่อมีการ์ดใหม่วางทับ แต่เอนจินปัจจุบัน **ทิ้งการ์ดเดิมลง discard** (ดู CORE_STATE_MACHINE §Decisions)
   ทำให้ Guts stack, guts cost payment, และ effect ที่อ้าง Guts ทำงานไม่ได้ (ถูก mark เป็น `guts-required` = unsupported)
3. **Set Area ไม่ใช่ Zone จริง** — ใช้ตัวนับ `lostSets` แต่ §0-1-3-1-1 ผูกเงื่อนไขแพ้กับ
   "ประกาศ Lost ขณะ **เซตการ์ดในเซตเอเรีย = 0**" ซึ่งเป็นโซนจริงที่ effect อ้างถึงได้
4. **Power clamp ที่ไม่มีหลักฐาน** — `Math.max(0, …)` ใน `playCharacterAction`/`addPowerModifier`
   ยังไม่มีหลักฐานจากกติกา (ดู RULE_DECISIONS)
5. **ข้อจำกัดชื่อ Character ยังไม่ตรงจุด** — §1-4-5-4-1 จำกัดเฉพาะ Toss≠Receive(ชื่อ) และ Attack≠Toss(ชื่อ)
   และ Block ห้ามชื่อซ้ำภายในโซน — ไม่ใช่ chain รวมทุกเฟส
6. **นิยาม Center Blocker ผิดสมมุติฐาน** — §3-6-3-1: ผู้เล่น **เลือกเอง** ว่าการ์ดใบไหนเป็น Center Blocker
   ไม่ผูกกับ Position "Middle Blocker" ตามที่ spec สมมุติ

---

## A. ตารางช่องว่างต่อระบบ

| ระบบ | พฤติกรรมปัจจุบัน | กติกาทางการ (อ้างอิง) | ปัญหา | ไฟล์ที่ต้องแก้ | Test ที่ต้องเพิ่ม |
|---|---|---|---|---|---|
| **การจัดเด็ค** | `validateDeck`: 40 ใบพอดี, Event ≤ 8 | §4-1-2: 40 ใบพอดี, イベント ≤ 8 ✔ | ตรงแล้ว แต่ยังไม่รองรับ permanent-skill ที่แก้เงื่อนไข (§4-1-2-1) | `lib/game-engine.ts` (validateDeck), `lib/deck-analysis.ts` | เด็ค 40, Event ≤ 8, boundary 39/41/9 |
| **เลือกผู้ได้สิทธิ์เสิร์ฟ** | coin-flip จาก seeded RNG กำหนด server | §4-2-1-2: สุ่ม 1 คน → คนนั้น **เลือก**ว่าจะถือสิทธิ์เสิร์ฟหรือสละให้คู่แข่ง | ปัจจุบันไม่มีขั้น "เลือก/สละ" — ต้องมี `chooseInitialServer` | `lib/game-engine.ts`, `app/page.tsx`/MatchScreen (SP UI) | winner-of-flip เลือก server ได้ทั้ง 2 ทาง |
| **Starting Hand** | จั่ว 6 ใบ | §4-2-1-4: จั่ว 6 ใบ ✔ | ตรง | — | hand = 6 ตอนเริ่ม |
| **Mulligan** | ตรวจในเทสต์ว่ามี? (ต้องยืนยัน) | §4-2-1-4-1: คืนกี่ใบก็ได้ → shuffle → จั่วกลับจนครบ 6, ทำได้ **1 ครั้ง**, เรียงจาก server ก่อน | ต้องมี `selectMulliganCards`/`confirmMulligan`, ครั้งเดียว | `lib/game-engine.ts` | mulligan คืน N ใบ, ทำซ้ำไม่ได้ |
| **Set Cards** | วาง 2 ใบ (นับเป็นตัวเลข) | §4-2-1-5: วางบนสุดของเด็ค 2 ใบ คว่ำใน Set Area (โซนจริง §3-11) | Set Area ต้องเป็น Zone จริง (UID) ไม่ใช่ counter | `lib/game-engine.ts` (state), `lib/save-state.ts` | set area = 2 uids ตอนเริ่ม |
| **Start Phase** | ❌ ไม่มี | §5-6: ฝ่ายรับเลือก block/receive; มี trigger "start phase開始/終了時" | ต้องเพิ่มเฟส `start` + `chooseDefenseRoute` | `lib/game-engine.ts`, `docs/CORE_STATE_MACHINE.md` | start→block / start→draw |
| **Serve** | เฟส `serve`: server ลง 1 CHARACTER + Event/all-dash | §5-5, §1-4-5-4-1: ลง 1 ใบใน Serve Area; offense = servePoint (+mods §5-17-3) | ขาด登場ステップ/フリーステップ/オフェンス算出 แยกกันตาม §5-5 | `lib/game-engine.ts` | serve offense = servePoint + mods |
| **Receive** | เฟส `receive` หลัง `draw` | §5-8→5-9: Draw Phase จั่ว 1 → Receive Phase ลง 1 receive char; defense = receivePoint (§5-18-4) | ลำดับ draw→receive ต้องเป็นเฟสแยกพร้อม trigger; ปัจจุบัน `draw` เป็น pass-through | `lib/game-engine.ts` | draw จั่ว 1 ก่อน receive |
| **Toss** | เฟส `toss` | §5-10, §1-4-5-4-1: ลง 1 toss char; **ห้ามชื่อซ้ำกับ Receive char** | ต้อง enforce name ≠ receive | `lib/game-engine.ts` | toss ชื่อซ้ำ receive → illegal |
| **Attack** | เฟส `attack`; offense = toss+attack | §5-11, §5-17-5: offense = tossPoint + attackPoint + mods; **ห้ามชื่อซ้ำกับ Toss char** | ต้อง enforce name ≠ toss; ตรวจสูตร | `lib/game-engine.ts` | attack = toss+attack; ชื่อซ้ำ toss → illegal |
| **Block** | เฟส `block`: ลงหลายใบ stack, `finishBlock` (≥1) | §5-7, §3-6, §1-4-5-4-1: 1–3 ใบ, ห้ามชื่อซ้ำ, 1 ใบเป็น Center (เลือกเอง) ที่เหลือ Side; Side → drop เมื่อจบเฟส (§5-7⑦) | ขาด center/side slot, ห้ามชื่อซ้ำ, ย้าย side→drop, จำกัด ≤3 | `lib/game-engine.ts` | ≤3, ห้าม 4 ใบ, ชื่อซ้ำ, center 1 ใบ, side→drop |
| **End Phase** | ❌ ไม่มี (ยุบเข้า transition) | §5-12: trigger "ターン終了時", Cleanup Step (§5-19) | ต้องมีเฟส `end` + cleanup ล้าง continuous effect | `lib/game-engine.ts` | end phase มี, continuous หมดอายุ |
| **Interval** | inline ใน `resolveSetLoss` | §5-3: refill 6, loser หยิบ set card 1, จบ continuous effect ทั้งสองฝ่าย, winner ได้เสิร์ฟ | ต้องเป็นเฟส/ลำดับตาม §5-3 ①–⑥ ชัดเจน | `lib/game-engine.ts` | interval refill 6 & set card & serve |
| **Lost** | `lost` command → `resolveSetLoss` | §1-4-9: Lost เกิดได้ 3 ทาง (登場ไม่ลง / free step / judge fail) + §5-20 LostSet Step | ต้องแยก auto-lost (登場/judge) กับ active lost (free step) | `lib/game-engine.ts` | auto-lost เมื่อลง char ไม่ได้ |
| **Win Condition** | `lostSets >= 3` | §0-1-3-1-1: แพ้เมื่อ **ประกาศ Lost ขณะ Set Area = 0** (เริ่ม 2 ใบ) | ต้องผูกกับโซน Set Area จริง ไม่ใช่ counter | `lib/game-engine.ts` | lost ครั้งที่ 3 (set=0) → finished |
| **Guts** | ❌ ทิ้งการ์ดเก่าลง discard; effect guts = unsupported | §8-3-1-1: การ์ดถูกทับ → กลายเป็น Guts (stack ใต้ character); §1-4-8: จ่าย Guts = ย้าย N ใบไป drop | ต้องมี CourtStack {character, guts[]} + cost payment | `lib/game-engine.ts` (Zone model), view-model | guts stack order, จ่าย guts, char→guts เมื่อทับ |
| **Event Timing** | timing icon → `timingAllows(def, phase)` | §1-4-6-2 + §2-12: Event เล่นได้ใน **Free Step** ของเฟสที่ icon อนุญาต; หลายใบต่อเฟสได้ | ต้อง gate ด้วย Free Step (หลัง登場/draw) ไม่ใช่ทั้งเฟส | `lib/game-engine.ts` | event เฉพาะ free step, หลายใบต่อเฟส |
| **Skill Timing** | vocab จำกัด (draw/discard/recover/modifyPower/…) | §6: passive/active/event/immediate/continuous/replacement + §5-4 Check Process (待機→解決) | ขาด trigger queue, passive/delayed, replacement, check process | `lib/game-engine.ts`, effect resolver ใหม่ | trigger order, pending choice, passive |
| **Character Name Restriction** | (ต้องยืนยันในโค้ด) | §1-4-5-4-1: Toss≠Receive(ชื่อ), Attack≠Toss(ชื่อ), Block ห้ามชื่อซ้ำในโซน | enforce เฉพาะคู่ที่กำหนด ไม่ใช่ทุกคู่ | `lib/game-engine.ts` | toss=receive illegal, attack=toss illegal, **attack=receive legal** |
| **Block Position Restriction** | ไม่มี center/side | §3-6-3-1: 1 ใบเป็น Center (**ผู้เล่นเลือก**), ที่เหลือ Side; ไม่มี center → ≤2 ใบ side | Center = role ที่เลือกเอง **ไม่ผูก Position** | `lib/game-engine.ts` | center 1 ใบ, side ≤2 |
| **Deck Exhaustion** | มี `recycle` (ต้องยืนยันพฤติกรรม) | ⚠️ **ต้องยืนยันจาก Q&A** — v1.05 ที่อ่านยังไม่พบข้อ recycle/penalty ชัดเจน | ต้องตรวจ Q&A ว่าจั่วจากเด็คว่างเกิดอะไร | `lib/game-engine.ts` | (รอ ruling) |
| **Discard/Trash/Recycle** | `discard` = drop, มี recycle | §3-4 Drop Area (公開, stack); การ์ดที่จ่ายเป็น guts / side blocker ไป drop | ตรวจว่า recycle มีจริงตามทางการหรือไม่ | `lib/game-engine.ts` | side blocker → drop, guts → drop |
| **Hidden Information** | `sanitizeMatchForPlayer` ล้าง deck/set/hand คู่แข่ง/rng | §3-2, §3-11 (非公開領域); §3-1-5-2-1 ลำดับที่ซ่อน | ต้องล้าง Set Area (โซนใหม่) ด้วย | `lib/game-engine.ts` | leak test ครอบ set area |
| **Card Effect Resolution** | vocab typed แต่ unknown → unsupported (ดี) | §6-9…6-12: immediate/continuous/replacement/special | ต้องขยาย resolver registry + keyword | resolver ใหม่ | keyword resolvers |
| **AI legality** | AI ใช้ `getLegalCommands` + sanitize (ต้องยืนยัน) | ต้องใช้ legal commands + sanitized view เท่านั้น | ต้องคง after refactor | `lib/*` (ai), tests/ai | AI ไม่เห็น hidden, ไม่ illegal |
| **Save migration** | versioned save (RULESET_VERSION) | — (ต้องออกแบบ schema ใหม่สำหรับ CourtStack) | save เก่าไม่มี CourtStack → reject | `lib/save-state.ts` | compatible/migrated/rejected |
| **สนามและตำแหน่งการ์ด** | `CourtView.tsx` ไฟล์เดียว 64 บรรทัด | Section D + playmat PNG (รอไฟล์) | ต้อง refactor เป็น component ตามโซน | `app/components/*`, `app/styles/match.css` | ทุก zone ใน DOM, block 3 slot, no overflow |

---

## B. คีย์เวิร์ดทางการ (§9) — ต้องมี Resolver

จาก §9 (ทั้งหมด delayed/immediate/continuous ที่นิยามชัด):

| Keyword (JP) | §  | สรุปผล (อ้างอิงกติกา) |
|---|---|---|
| ドシャット N (Doshat) | §9-2 | Block สำเร็จ → delayed: ターン終了時 offense point = N (กันฝ่ายตรงข้าม receive สำเร็จ) |
| ワンタッチ N (One Touch) | §9-3 | Block: offense ของ attack ฝ่ายตรงข้าม −N; **ข้าม block phase → ไป Draw Phase ของตน** (block กลายเป็น receive) |
| フェイント N (Feint) | §9-4 | Attack → delayed ターン終了時 offense = N; เทิร์นถัดไปคู่แข่ง **ลง block char ไม่ได้** |
| ブロックアウト N (Block Out) | §9-5 | เทิร์นคู่แข่งถัดไป ถ้าลง block char ที่ block point เดิม ≤ N → คู่แข่ง **Lost** |
| ターン 1 (Turn 1) | §9-6 | จำกัดใช้สกิลของการ์ดชื่อเดียวกัน 1 ครั้ง/เทิร์น |
| A パス N (A Pass) | §9-7 | เมื่อ toss char登場 → +N toss point |
| ツーアタック N (Two Attack) | §9-8 | attack offense = N; **ข้าม toss phase → End Phase**; เทิร์นคู่แข่งลง block ไม่ได้ |
| バックアタック N (Back Attack) | §9-9 | การ์ดลงใน Attack Area; attack point = N |

---

## C. ประเด็นที่ยังต้อง Official Ruling (ห้ามเดา — บันทึกไว้)

1. **Serve → บังคับ Receive? / Block Return → บังคับ Receive?**
   spec (C2) และ tests #7/#9 สมมุติว่า serve และ block-return **บล็อกไม่ได้**
   แต่ Comprehensive Rules §5-6 (Start Phase) ให้เลือก block/receive **โดยไม่จำกัดตามที่มาของบอล**
   และ §5-17-4 กำหนด block offense = 0 ได้เสมอ → **ยังไม่พบข้อห้ามใน v1.05**
   ต้องยืนยันจาก **Rule Sheet / Beginner Guide / Q&A** ก่อน encode
   → จนกว่าจะยืนยัน: **ไม่ hardcode ข้อห้ามนี้** ใน engine (จะทำเป็น rule flag ที่ปิดได้)
2. **Deck Exhaustion** — จั่วจากเด็คว่างเกิดอะไร (recycle? lost? penalty?) — v1.05 ที่อ่านยังไม่ระบุชัด ต้องตรวจ Q&A
3. **Hand เกิน 6 ใน Interval** — §5-3 ระบุ "จั่วจนครบ 6" (เติมขึ้น) แต่ไม่ระบุการลดถ้าเกิน 6 → ต้องตรวจ Q&A ว่าต้องทิ้งหรือไม่ (spec H ห้ามบังคับลดโดยไม่มีหลักฐาน)
4. **Power ติดลบ** — §5-17/5-18 ไม่ระบุ clamp ≥ 0 ชัด; การเปรียบเทียบใช้ `<` (defense < offense = fail, §5-15-3) → ควรเก็บค่าลบไว้จนกว่าจะพบหลักฐานตรงข้าม

---

## D. ลำดับการแก้ (Roadmap ตาม commit ที่วางไว้)

1. `docs: audit official rules and court gaps` ← **เอกสารนี้ + RULE_DECISIONS.md**
2. `feat: implement official setup and mulligan` (§4-2)
3. `feat: implement ball origin and defense legality` (§5-2/5-6 + rally context)
4. `feat: implement official block structure` (§5-7/§3-6)
5. `feat: add guts court stacks` (§8-3/§1-4-8)
6. `feat: implement official event timing and effects` (§5-4/§6/§9)
7. `feat: rebuild official playmat court UI` (Section D — รอ PNG)
8. `test: add official rules scenarios and simulation gates`
9. `docs: update rules and visual audit`

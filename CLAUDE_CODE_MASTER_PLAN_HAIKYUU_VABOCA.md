# Claude Code Master Plan — Haikyuu Vaboca Complete GitHub Pages Edition

Repository: `https://github.com/Ernestyy52/Haikyuu-Vaboca.git`

## 0) เป้าหมาย

ทำเกมการ์ดเวอร์ชันสมบูรณ์สำหรับเล่นกับ AI บน GitHub Pages โดยต้อง:

- เปิดจาก `https://ernestyy52.github.io/Haikyuu-Vaboca/`
- เป็น Static Web App 100%; ห้ามต้องใช้ `/api`, D1, Worker, Supabase หรือ server runtime
- เล่นตั้งแต่หน้าแรก → จัดเด็ค → Tutorial/AI Match → จบเกม → เล่นใหม่ ได้โดยไม่ค้าง
- รองรับ Desktop, Mobile และ PWA
- กติกาและผลการ์ดที่รองรับต้อง deterministic, testable และไม่เดาผล
- เก็บระบบ Social Lobby/ตัวละคร 8-bit/ออนไลน์ไว้ทำภายหลังเท่านั้น
- ห้าม merge Draft PR #1 ทั้งก้อน
- ห้ามเริ่มสร้าง Social Lobby, realtime presence, friend, challenge หรือ PvP ในงานชุดนี้

> Definition of “complete v1”: เกมหลักไม่มี dead-end, มีชุดเด็คที่ตรวจสอบแล้ว, AI เล่นจบได้, UX เข้าใจง่าย, Pages deploy ผ่าน และการ์ดที่ระบบยังไม่รองรับจะไม่ถูกนำไปใช้ใน Verified Mode แบบเงียบ ๆ

---

## 1) วิธีใช้ไฟล์นี้แบบประหยัด Token

ทำ **ทีละ Phase และหนึ่ง Phase ต่อหนึ่ง Claude Code session** เท่านั้น

เริ่ม Phase ใหม่:

```bash
git status
claude --model opusplan --effort high
```

จากนั้นสั่ง:

```text
Read CLAUDE_CODE_MASTER_PLAN_HAIKYUU_VABOCA.md and docs/PHASE_STATUS.md.
Execute PHASE N only. Inspect files selectively, do not load lockfiles/catalog/images unless required.
Plan first, then implement, test, commit, update PHASE_STATUS, and stop.
```

หลังจบ Phase:

```text
/clear
```

ถ้ายังทำ Phase เดิมไม่เสร็จและต้องต่อ:

```text
/compact
Continue the current phase from docs/PHASE_STATUS.md. Do not restart completed work.
```

กติกาประหยัด Token:

1. อ้าง path ไฟล์แทนการแปะเนื้อหาไฟล์ยาว
2. ใช้ `rg`, `git diff --stat`, targeted tests และอ่านเฉพาะช่วงที่เกี่ยวข้อง
3. ห้ามอ่าน `package-lock.json`, card JSON ทั้งไฟล์ หรือ asset binary โดยไม่มีเหตุผล
4. สร้างรายงานสั้นใน `docs/PHASE_STATUS.md`; ห้ามเขียนรายงานซ้ำหลายไฟล์
5. ทุก Phase ต้องจบด้วย commit แยก
6. หยุดหลัง Phase สำเร็จ; ห้ามเริ่ม Phase ถัดไปเอง
7. หากพบงานเกินขอบเขต ให้บันทึก backlog ไม่ขยาย scope

---

## 2) Model และ Effort ที่แนะนำ

ใช้ alias เพื่อให้ Claude Code เลือกรุ่นล่าสุดที่บัญชีรองรับ ตรวจด้วย `/model` และ `/status`

| งาน | Model | Effort |
|---|---|---|
| วางแผน/สถาปัตยกรรม/เลือกแนวทาง | `opusplan` | `high` |
| กติกาซับซ้อน, effect engine, bug ข้ามหลายระบบ | `opus` | `xhigh` ถ้ามี; ไม่มีก็ `high` |
| เขียน feature, tests, UI, refactor ตามแผน | `sonnet` | `high` |
| CSS, docs, rename, mechanical cleanup | `sonnet` | `medium` |
| ตรวจไฟล์สั้น/งานซ้ำง่าย | `haiku` | `low` |
| ปัญหายากมากที่แก้ไม่ออกหลังมีหลักฐาน | `opus` | `max` เฉพาะ session นั้น |

คำแนะนำราย Phase:

- Phase 0: `opusplan + high`
- Phase 1: `sonnet + high`
- Phase 2: `opus + xhigh/high`
- Phase 3: วางแผน `opusplan + high`; ลงมือ `sonnet + high`
- Phase 4: `sonnet + high`; เปลี่ยนเป็น Opus เฉพาะ root-cause ที่ยาก
- Phase 5: `sonnet + medium/high`
- Phase 6: `sonnet + high`
- Phase 7: `sonnet + high`
- Phase 8: `sonnet + medium`
- Phase 9: `opusplan + high` แต่ทำเอกสารเท่านั้น

ห้ามใช้ `max` เป็นค่าเริ่มต้น เพราะสิ้นเปลืองและอาจคิดเกินจำเป็น  
ใช้คำว่า `ultrathink` เฉพาะการตัดสินใจครั้งเดียวที่กระทบสถาปัตยกรรมหรือกติกาหลายระบบ

---

## 3) กฎการทำงานบังคับ

### Git safety

ก่อนแก้ไข:

```bash
git fetch origin
git status --short
git branch --show-current
git log --oneline -5
```

- ห้ามลบหรือ overwrite งานที่ยังไม่ commit
- ถ้า working tree ไม่สะอาด ให้รายงานและแยกเฉพาะไฟล์ที่เกี่ยวข้อง
- ใช้ branch:

```bash
git switch main
git pull --ff-only
git switch -c feature/core-game-v1-pages
```

- Draft PR #1 `feature/multiplayer-social-lobby` เป็น reference เท่านั้น
- ห้าม merge/cherry-pick PR #1 ทั้งก้อน
- สามารถอ่านและ port เฉพาะ core game fixes แบบ manual พร้อม tests
- ห้ามแตะ `app/components/SocialLobby.tsx`, `app/styles/social.css`,
  `lib/social/**`, `supabase/**` ยกเว้นย้ายออกจาก static build หรือเขียน backlog

### Static GitHub Pages contract

GitHub Pages build ต้อง:

- ไม่มี server import ใน client bundle
- ไม่เรียก `/api/rooms`
- ไม่ต้องมี secrets
- ใช้ base path `/Haikyuu-Vaboca/`
- asset URL, manifest, service worker และ navigation ต้องรองรับ project subpath
- refresh หน้าใด ๆ ต้องไม่ 404
- มี `.nojekyll` ใน artifact หากจำเป็น
- deploy ผ่าน GitHub Actions
- online controls ต้องถูกซ่อนหรือแสดง “Online mode — Coming later”
- local save ใช้ browser storage พร้อม schema version และ migration

### Quality contract

- ห้ามแก้ test ให้ผ่านโดยลดความเข้มงวด
- ห้าม `any`, silent catch หรือ random mutation เพื่อหลบ bug โดยไม่มีเหตุผล
- ห้าม claim ว่า effect ทำงาน หากยังเป็น no-op
- Game state เป็น source of truth; UI ห้ามคำนวณกติกาซ้ำ
- RNG ต้อง seed ได้
- ทุก command ต้อง validate ผ่าน engine
- AI ใช้ legal command API เดียวกับผู้เล่น
- state transition ต้อง immutable หรือ clone อย่างชัดเจน
- UI ภาษาไทยเป็นหลัก; identifier/code เป็นอังกฤษ
- ห้ามนำ asset ใหม่ที่ไม่ทราบสิทธิ์เข้ามา
- แสดง disclaimer ว่าเป็น fan-made educational/non-commercial prototype และไม่เกี่ยวข้องกับเจ้าของสิทธิ์

### จบทุก Phase ด้วย

1. รัน tests ตาม Phase
2. สรุปไฟล์ที่แก้
3. อัปเดต `docs/PHASE_STATUS.md`
4. commit ชื่อ `phase-N: <summary>`
5. แสดง:
   - ผลทดสอบ
   - known limitations
   - commit hash
   - exact command สำหรับ Phase ต่อไป
6. หยุด

---

# PHASE 0 — Baseline, Audit และ Recovery Plan

## Objective

สร้าง baseline ที่เชื่อถือได้โดยยังไม่เปลี่ยน behavior เกม

## Tasks

1. ตรวจ branch, uncommitted files, Draft PR #1 และ scripts ปัจจุบัน
2. รัน:
   ```bash
   npm ci
   npm test
   npm run lint
   npx tsc --noEmit
   npm run build
   ```
3. ตรวจ `package.json`, entry points, current Pages workflow, base-path handling
4. ตรวจเฉพาะสถาปัตยกรรม:
   - `app/page.tsx`
   - `lib/game-engine.ts`
   - `app/game-data.ts`
   - deck builder, match UI, tests
   - API/server imports ที่อาจหลุดเข้า static build
5. สร้าง:
   - `docs/PHASE_STATUS.md`
   - `docs/CORE_GAME_V1_SCOPE.md`
   - `docs/STATIC_RUNTIME_CONTRACT.md`
6. ทำ support inventory แบบ generated summary:
   - total cards
   - effects modeled/unmodeled
   - keywords
   - current starter decks
7. กำหนด test commands ที่เร็วสำหรับ loop และ full gate สำหรับก่อน commit
8. ห้ามแก้ Social Lobby

## Acceptance

- baseline commands มีผล PASS/FAIL จริง
- รู้สาเหตุของ failure ทุกข้อ
- มีรายการไฟล์ server-only ที่ Pages ต้องไม่ import
- มี release scope ที่ชัดเจน
- ไม่มี gameplay behavior change

---

# PHASE 1 — GitHub Pages Static Foundation

## Objective

ให้เกม build และรันบน project Pages path โดยไม่พึ่ง backend

## Tasks

1. สร้าง/ซ่อม static entry และ build:
   ```json
   {
     "build:pages": "...",
     "test:pages": "..."
   }
   ```
2. ใช้ Vite/Vinext path ที่เข้ากับโครงสร้างเดิม; ห้ามสร้าง app ใหม่ซ้ำ
3. base path มาจาก config เดียว
4. ทำ helper สำหรับ asset URL; ห้าม hardcode `/cards/...`
5. แยก server-only modules ออกจาก Pages bundle
6. ซ่อน online room UI ใน Pages build ด้วย compile-time capability flag
7. สร้าง GitHub Actions:
   - checkout
   - setup Node
   - `npm ci`
   - tests/typecheck/lint
   - build Pages
   - upload artifact
   - deploy Pages
8. static artifact ต้องมี manifest, service worker, card assets และ fallback
9. เพิ่ม automated checks:
   - `index.html` มี base path ถูก
   - JS/CSS/card URLs resolve
   - ไม่มี `/api/rooms` ใน static runtime
   - ไม่มี localhost หรือ Windows absolute paths
10. service worker ต้อง version cache และไม่เก็บ stale HTML แบบแก้ไม่ได้

## Acceptance

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build:pages
npm run test:pages
```

ผ่านทั้งหมด และ serve artifact locally จาก subpath ได้

---

# PHASE 2 — Official Core Rules and State Machine

## Objective

ทำ core rules ให้ถูกต้องและไม่มี dead-end ก่อนเพิ่ม effect/UI

## Scope

ตรวจ/port core fixes ที่มีหลักฐานจาก Draft PR #1 แบบเลือกเฉพาะส่วน ห้ามเอา Social code มาด้วย

## Tasks

1. เขียน state diagram จาก engine ปัจจุบัน
2. ทำให้ flow รองรับครบ:
   - setup
   - draw opening hand
   - mulligan ตามลำดับ
   - Set Cards
   - Serve
   - choose Receive/Block
   - Draw → Receive → Toss → Attack
   - Block 1–3 ใบและ finish
   - Guts/stacked court cards
   - Lost/Interval
   - match finished
3. null stat = เล่นไม่ได้; numeric `0` = เล่นได้
4. card rules identity ใช้ `cardNo`; art variant ใช้ `cardId`
5. negative power ต้องไม่ถูก clamp โดยผิดกติกา
6. canonical command API:
   - `getLegalCommands`
   - `applyCommand`
   - validation/error code
7. sanitize hidden state:
   - opponent hand/deck/set cards
   - no secret leakage in log/events
8. deterministic seeded RNG
9. add invariant assertions ใน test/dev:
   - card conservation
   - valid active player
   - valid phase
   - no duplicate uid
   - finished state has winner
10. เพิ่ม tests สำหรับทุก transition, illegal move และ edge case

## Simulation Gate

สร้าง headless test ให้ AI/auto-player เล่นอย่างน้อย 1,000 seeded matches และต้อง:

- จบทุกเกม
- ไม่มี uncaught error
- ไม่มี loop เกิน step cap
- ไม่มี invalid state
- report seeds ที่ fail

## Acceptance

Core tests + 1,000 simulations ผ่าน และ engine ไม่ต้องพึ่ง UI/browser/server

---

# PHASE 3 — Effect Engine and Verified Card Pool

## Objective

สร้างระบบ effect ที่ตรวจสอบได้ และไม่มีการ์ด “ดูเหมือนทำงานแต่จริง ๆ ไม่ทำ”

## Strategy

ห้าม hardcode logic กระจัดกระจายใน UI  
ใช้ effect vocabulary/DSL + keyword resolvers + card-specific adapter เฉพาะที่จำเป็น

## Tasks

1. Generate `docs/CARD_SUPPORT_MATRIX.json` จาก catalog:
   - cardNo
   - timing
   - keywords
   - resolver status
   - tests
   - verified/unverified
2. นิยาม effect operations ที่ typed:
   - draw
   - discard
   - recover
   - move/reveal/search/reorder
   - modify power
   - conditional
   - choose target
   - sequence
   - delayed/passive/replacement
   - Guts/court manipulation
3. ทำ timing/check process และ resolution queue
4. เพิ่ม resolver ของ keyword สำคัญตามหลักฐานกติกาใน repo:
   - Doshat
   - One Touch
   - Feint
   - Block Out
   - A Pass
   - Two Attack
   - Back Attack
5. unknown operation:
   - ห้ามเปลี่ยนผลเกม
   - แสดง unsupported อย่างชัดเจน
   - ห้ามอนุญาตใน Verified Mode
6. สร้าง `VERIFIED_CARD_POOL` จากการ์ดที่ effect ครบและมี tests
7. Collection แสดงการ์ดทั้งหมดได้ แต่ deck สำหรับ Verified Match ต้องผ่าน support validation
8. สร้าง starter decks อย่างน้อย 6 เด็คจาก verified pool
9. แต่ละ resolver ต้องมี unit test และ integration test อย่างน้อยหนึ่งกรณี
10. ทำ report:
    - verified card numbers
    - unsupported reasons
    - remaining backlog

## Release Rule

เกม v1 ถือว่าสมบูรณ์ได้เมื่อ:

- Verified Mode ไม่มี unsupported/no-op effect
- starter decks ทุกชุดเล่นจบได้
- การ์ดนอก verified pool มี badge และไม่ถูกใส่ใน Verified deck
- Sandbox mode อนุญาตการ์ดทดลองได้ แต่ต้องเตือนชัดเจน

อย่ารอ implement ทุก card หากข้อมูลกติกาไม่พอ; อย่าเดา  
ให้ความถูกต้องของ Verified Mode สำคัญกว่าตัวเลข coverage

---

# PHASE 4 — AI, Save/Resume และ Complete Match Loop

## Objective

ผู้เล่นเริ่มและจบเกมกับ AI ได้อย่างสมบูรณ์

## Tasks

1. AI ใช้ `getLegalCommands` เท่านั้น
2. AI difficulty:
   - Rookie: legal/random with basic scoring
   - Pro: phase-aware, power-aware, avoids obvious Lost
   - Champion: effect-aware, hand/deck planning, seeded tie-breaking
3. AI ต้องเลือก:
   - mulligan
   - defense route
   - multiple blockers
   - targets/choices
   - event timing
4. ห้าม AI อ่าน hidden player data ที่ sanitize แล้วไม่ควรเห็น
5. เพิ่ม turn watchdog เฉพาะเพื่อ report bug; ห้ามแก้ด้วย auto-Lost แบบเงียบ
6. Save:
   - profile
   - decks
   - settings
   - current AI match
7. storage schema มี version และ migration
8. Resume ต้องตรวจ ruleset/catalog version; incompatible save ให้แจ้งและเริ่มใหม่อย่างปลอดภัย
9. result screen:
   - winner
   - Lost history
   - key rally events
   - rematch
   - change deck
   - return home
10. stress test AI difficulties กับ starter decks

## Acceptance

- starter deck ทุกชุด vs AI ทุกระดับเล่นจบ
- save/reload/resume กลางทุก phase สำคัญได้
- rematch 10 ครั้งติดไม่ต้อง reload page
- no hidden-info cheating test ผ่าน

---

# PHASE 5 — UX, Tutorial, Mobile และ Game Feel

## Objective

ทำให้คนที่ไม่รู้กติกาสามารถเล่นได้ และดูเป็นเกมสมบูรณ์

## Tasks

1. ปรับ navigation:
   - Home
   - Tutorial
   - Collection
   - Deck Builder
   - AI Match
   - Settings/Credits
2. Tutorial แบบ interactive หนึ่ง match:
   - Serve
   - Receive vs Block
   - Draw
   - Toss + Attack
   - Event
   - Lost/Set Card
3. Match UI:
   - phase banner
   - active player
   - legal cards highlight
   - disabled reason
   - card zoom
   - Thai effect/timing explanation
   - offense/defense calculation
   - expandable match log
4. ห้าม UI คำนวณกติกาเอง; รับ derived view model จาก engine
5. animation:
   - card play
   - serve/receive/toss/attack/block
   - power comparison
   - Lost and victory
6. animation ต้องเคารพ `prefers-reduced-motion`
7. audio:
   - optional
   - mute/volume
   - ไม่มี autoplay ที่รบกวน
   - ใช้ asset ที่มีสิทธิ์หรือสร้างเอง
8. responsive:
   - 320px mobile
   - tablet
   - desktop
   - landscape
9. accessibility:
   - keyboard
   - visible focus
   - labels
   - contrast
   - non-color indicators
10. PWA install/offline shell
11. เพิ่ม disclaimer/credits ในหน้า About

## Acceptance

- Tutorial เล่นจบได้
- mobile ไม่มี horizontal overflow ที่สำคัญ
- controls กดได้ขั้นต่ำ 44px โดยประมาณ
- keyboard flow ใช้ได้
- reduced motion ใช้ได้
- Lighthouse/performance budget บันทึกใน status

---

# PHASE 6 — Deck Builder, Content และ Balance Validation

## Objective

ทำให้การสร้างเด็คเข้าใจง่าย ถูกกติกา และใช้กับ Verified Mode ได้จริง

## Tasks

1. filter/search:
   - name
   - card number
   - type
   - position/team
   - stat
   - timing
   - keyword
   - verified status
2. deck validation แบบ realtime:
   - 40 cards
   - Event limit
   - copy/rules identity rules
   - verified support
   - phase coverage
3. deck diagnostics:
   - Serve/Receive/Toss/Attack/Block availability
   - risk of forced Lost
   - event count
   - curve/role summary
4. starter deck cards ต้องมีคำอธิบาย:
   - play style
   - difficulty
   - strengths
   - weaknesses
5. import/export deck เป็น JSON text/file โดย validate schema
6. duplicate art variants ต้องไม่ทำให้ rules identity ผิด
7. ป้องกัน broken deck ก่อนเริ่ม Verified Match
8. Sandbox mode แยกออกจาก Verified อย่างชัดเจน
9. balance simulation:
   - starter deck round-robin
   - seeded
   - report win rate
   - ห้ามปรับกติกาทางการเพื่อ balance; ปรับเฉพาะ starter list/AI heuristic

## Acceptance

- deck builder ใช้ได้บน mobile
- invalid deck เริ่ม Verified Match ไม่ได้
- starter decks ทุกชุด valid
- report ไม่มี matchup ที่ชนะ/แพ้ 100% โดยไม่มีคำอธิบายจาก sample ที่เพียงพอ

---

# PHASE 7 — QA, Regression และ Release Hardening

## Objective

ปิด bug และสร้าง release gate ที่ตรวจซ้ำได้

## Tasks

1. Unit:
   - engine
   - effects
   - validation
   - storage migration
2. Integration:
   - complete match
   - tutorial
   - save/resume
   - deck builder → match → result
3. Browser tests ด้วย Playwright หรือ framework เดิม:
   - static build served under `/Haikyuu-Vaboca/`
   - desktop/mobile viewport
   - offline shell
4. asset audit:
   - broken URLs
   - duplicate unnecessary files
   - case-sensitive paths
   - oversized runtime assets
5. performance:
   - lazy load collection/card images
   - avoid rendering 385 full-size cards at once
   - no large JSON parse repeated every render
6. error boundary/recovery:
   - corrupted local storage
   - missing image
   - incompatible save
7. security:
   - no secrets
   - no unsafe HTML
   - imported deck schema validation
8. run deterministic 5,000-match simulation as final gate
9. manual smoke checklist; หาก browser automation ใช้ไม่ได้ ให้บอกตรง ๆ และสร้าง checklist ห้าม claim ว่าทดสอบภาพแล้ว
10. สร้าง `docs/RELEASE_CHECKLIST.md` และ `docs/KNOWN_LIMITATIONS.md`

## Required Gate

```bash
npm ci
npm test
npm run lint
npx tsc --noEmit
npm run build:pages
npm run test:pages
```

รวม browser tests และ simulations ต้องผ่าน

---

# PHASE 8 — GitHub Pages Production Release

## Objective

deploy รุ่นสมบูรณ์และยืนยัน URL จริง

## Tasks

1. ตรวจ workflow permissions:
   - Pages read/write ตามจำเป็น
   - id-token
   - concurrency
2. deploy จาก `main` ผ่าน GitHub Actions
3. artifact ต้องไม่เก็บ source secrets หรือ server config
4. ตั้ง Pages source เป็น GitHub Actions
5. push feature branch และเปิด PR:
   - phase summary
   - tests
   - screenshots ถ้ามี
   - known limitations
6. หลัง review ให้ merge ตามคำสั่งผู้ใช้เท่านั้น
7. เมื่อ main deploy:
   - ตรวจ HTTP 200
   - ตรวจ CSS/JS/cards
   - เปิด Home/Tutorial/Deck/Match
   - refresh deep state/fallback
   - PWA manifest/service worker
8. เพิ่ม release tag:
   ```text
   v1.0.0-pages
   ```
9. README ต้องมี:
   - Play link
   - features
   - controls
   - local setup
   - build/test
   - verified mode explanation
   - disclaimer
   - future online note

## Final Release Criteria

- GitHub Pages URL เปิดได้จริง
- AI match เล่นจบได้
- Tutorial เล่นจบได้
- Verified decks ไม่มี unsupported effects
- mobile usable
- reload/resume works
- all release gates pass
- ไม่มี Social/PvP mock ถูกนำเสนอว่า online จริง

---

# PHASE 9 — Future Online Architecture Only (NO IMPLEMENTATION)

## Objective

เตรียมแผน Lobby 8-bit และ PvP หลัง v1 โดยไม่เขียน feature ตอนนี้

## Allowed Output

สร้างเอกสารเดียว:

```text
docs/FUTURE_ONLINE_ARCHITECTURE.md
```

ต้องอธิบาย:

- GitHub Pages = client hosting only
- external authoritative backend required
- identity/profile/deck ownership
- realtime presence
- map zones
- 8-bit avatar state
- movement snapshots + interpolation
- collision authority
- nearby interaction
- friend/challenge lifecycle
- authoritative match room
- reconnect/resume
- anti-cheat
- moderation/rate limits
- migration path from current D1 room API
- what can be reused from Draft PR #1
- what must be rewritten
- phased backend choices and cost tradeoffs

## Forbidden

- ห้าม merge Draft PR #1
- ห้ามเพิ่ม SocialLobby route
- ห้ามเพิ่ม Supabase credentials
- ห้ามเปิด realtime networking
- ห้ามเปลี่ยนหน้า release v1

---

## 4) Prompt สั้นสำหรับแต่ละ Phase

ใช้หลัง `/clear`:

### Phase 0

```text
Read the master plan and execute Phase 0 only. Audit before editing. Establish truthful baseline, scope, static runtime contract, and PHASE_STATUS. No gameplay or social changes. Test, commit, stop.
```

### Phase 1

```text
Read Phase 1 and PHASE_STATUS. Make GitHub Pages a static, subpath-safe build with no runtime API dependency. Add tests and deployment workflow. Do not touch social features. Test, commit, stop.
```

### Phase 2

```text
Read Phase 2 and PHASE_STATUS. Ultrathink about the official state machine, then implement core rules and invariants only. Manually port only proven core fixes from Draft PR #1. Add 1,000 seeded simulations. Test, commit, stop.
```

### Phase 3

```text
Read Phase 3 and PHASE_STATUS. Build a typed effect resolver and generated support matrix. Verified Mode must contain no silent unsupported effects. Prefer a correct curated pool over guessed coverage. Test, commit, stop.
```

### Phase 4

```text
Read Phase 4 and PHASE_STATUS. Complete AI, save/resume, rematch, and full match loop using the same legal command API. Prove no hidden-information cheating. Test, commit, stop.
```

### Phase 5

```text
Read Phase 5 and PHASE_STATUS. Make the game teachable, responsive, accessible, and polished without duplicating rules in UI. Add tutorial and game-feel improvements. Test, commit, stop.
```

### Phase 6

```text
Read Phase 6 and PHASE_STATUS. Finish deck-building UX, verified validation, starter decks, import/export, diagnostics, and balance simulations. Do not alter official rules for balance. Test, commit, stop.
```

### Phase 7

```text
Read Phase 7 and PHASE_STATUS. Run release hardening: unit, integration, browser, static subpath, asset, storage, accessibility, performance, and 5,000-match simulation gates. Fix root causes. Test, commit, stop.
```

### Phase 8

```text
Read Phase 8 and PHASE_STATUS. Prepare the production GitHub Pages PR and deployment. Do not merge without explicit user instruction. Verify the real Pages URL when available, update release docs, commit, stop.
```

### Phase 9

```text
Read Phase 9 and PHASE_STATUS. Write FUTURE_ONLINE_ARCHITECTURE.md only. Do not implement, merge, expose, or enable Social Lobby/PvP. Commit documentation and stop.
```

---

## 5) Format รายงานที่ Claude ต้องตอบหลังจบ Phase

```text
PHASE N — COMPLETE / BLOCKED

Changed:
- ...

Verification:
- command: PASS/FAIL
- command: PASS/FAIL

Evidence:
- key behavior/test added
- simulation count/seeds
- Pages artifact/path result

Known limitations:
- ...

Commit:
- <hash> <message>

Next:
- exact command/prompt for Phase N+1
```

ห้ามตอบว่า “เสร็จ” หากยังไม่ได้รัน required gate  
ห้ามเริ่ม Phase ถัดไปเอง  
ห้ามทำ Social Lobby ก่อน Phase 9 และ Phase 9 เป็นเอกสารเท่านั้น

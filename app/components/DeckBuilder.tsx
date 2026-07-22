"use client";

import { useMemo, useRef, useState } from "react";
import {
  CARDS, CARDS_BY_ID, DECK_SIZE, EVENT_LIMIT, MAX_DECKS, SCHOOLS, SCHOOL_LABELS,
  createDefaultDeck, schoolOf, totalFor,
  type CardDefinition, type Filter, type SavedDeck,
} from "../game-data";
import { isCardVerified } from "@/lib/game-engine";
import { analyzeDeck } from "@/lib/deck-analysis";
import { exportDeck, importDeck } from "@/lib/deck-io";
import { STARTER_DECKS } from "@/lib/starter-decks";
import { CollectionCard } from "./CollectionCard";

const PAGE_SIZE = 60;
const ACTION_LABEL: Record<string, string> = {
  serve: "เสิร์ฟ", receive: "รับ", toss: "เซต", attack: "บุก", block: "บล็อก",
};

export function DeckBuilder({
  deck, setDeck, deckName, setDeckName,
  decks, activeDeckId, onSelectDeck, onNewDeck, onDeleteDeck, onPlay,
}: {
  deck: string[];
  setDeck: (deck: string[]) => void;
  deckName: string;
  setDeckName: (name: string) => void;
  decks: SavedDeck[];
  activeDeckId: string;
  onSelectDeck: (id: string) => void;
  onNewDeck: () => void;
  onDeleteDeck: (id: string) => void;
  onPlay: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [verifiedMode, setVerifiedMode] = useState(true);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [notice, setNotice] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const fileRef = useRef<HTMLInputElement>(null);
  const counts = useMemo(() => {
    const next = new Map<string, number>();
    deck.forEach((id) => next.set(id, (next.get(id) || 0) + 1));
    return next;
  }, [deck]);
  const events = deck.filter((id) => CARDS_BY_ID.get(id)?.kind === "event").length;
  const characters = deck.length - events;
  const analysis = useMemo(
    () => analyzeDeck(deck, { verified: verifiedMode }),
    [deck, verifiedMode],
  );
  const issues = analysis.issues;
  const canPlay = verifiedMode ? analysis.verifiedValid : analysis.valid;
  const catalogCharacters = CARDS.filter((card) => card.kind === "character").length;
  const catalogEvents = CARDS.length - catalogCharacters;
  const canonicalCards = new Set(CARDS.map((card) => card.cardNo)).size;

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return CARDS.filter((card) => {
      const typeMatch = filter === "all" || card.kind === filter;
      if (!typeMatch) return false;
      if (schoolFilter !== "all" && schoolOf(card) !== schoolFilter) return false;
      if (verifiedOnly && !isCardVerified(card.id)) return false;
      if (!term) return true;
      return [
        card.name, card.nameJa, card.nameRuby, card.cardNo,
        card.affiliationJa, card.effectThai, card.effectSourceJa,
      ].some((value) => value?.toLocaleLowerCase().includes(term));
    });
  }, [filter, schoolFilter, search, verifiedOnly]);

  const flash = (message: string) => setNotice(message);

  const changeCount = (card: CardDefinition, delta: number) => {
    const current = counts.get(card.id) || 0;
    if (delta > 0) {
      if (verifiedMode && !isCardVerified(card.id)) {
        flash("การ์ดนี้ยังไม่รองรับ Verified — ปิดโหมด Verified เพื่อทดลองใน Sandbox");
        return;
      }
      if (deck.length >= DECK_SIZE) return;
      if (card.kind === "event" && events >= EVENT_LIMIT) return;
      setDeck(deck.concat(card.id));
      return;
    }
    if (!current) return;
    const index = deck.lastIndexOf(card.id);
    setDeck(deck.filter((_, itemIndex) => itemIndex !== index));
  };

  const loadStarter = (id: string) => {
    const starter = STARTER_DECKS.find((entry) => entry.id === id);
    if (!starter) return;
    setDeck([...starter.cardIds]);
    setDeckName(starter.name);
    flash(`โหลดเด็ค ${starter.name} แล้ว`);
  };

  const handleExport = async () => {
    const json = exportDeck(deckName, deck);
    try {
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = (deckName || "deck").replace(/\s+/g, "-") + ".json";
      link.click();
      URL.revokeObjectURL(url);
      flash("ส่งออกเด็คแล้ว");
    } catch {
      await navigator.clipboard?.writeText(json).then(() => flash("คัดลอก JSON เด็คแล้ว"));
    }
  };

  const handleImportText = (raw: string) => {
    const result = importDeck(raw, { verified: verifiedMode });
    if (!result.ok) {
      flash("นำเข้าไม่สำเร็จ: " + result.error);
      return;
    }
    setDeck(result.cardIds);
    setDeckName(result.name);
    flash(`นำเข้าเด็ค ${result.name} แล้ว`);
  };

  const completion = Math.min(100, Math.round((deck.length / DECK_SIZE) * 100));
  const average = Math.round(
    deck.reduce((sum, id) => sum + totalFor(CARDS_BY_ID.get(id)), 0) /
      Math.max(1, characters),
  );

  return (
    <main className="deck-screen page-enter">
      <header className="section-heading">
        <div>
          <p className="eyebrow">OFFICIAL CARD AUDIT · DECK BUILDER</p>
          <h1>เด็คของฉัน</h1>
          <span>เด็ค 40 ใบ · อีเวนต์ไม่เกิน 8 ใบ · ใส่การ์ดชื่อเดียวกันซ้ำได้ตามกติกา BREAK</span>
        </div>
        <button className="button button--primary" onClick={onPlay}
          disabled={!canPlay}>
          ใช้เด็คนี้เล่น
        </button>
      </header>

      {notice ? <p className="deck-notice" role="status">{notice}</p> : null}

      <section className="catalog-audit" aria-label="ผลตรวจฐานข้อมูลการ์ด">
        <div><b>{CARDS.length}</b><span>ภาพการ์ดในชุด</span></div>
        <div><b>{canonicalCards}</b><span>รหัสการ์ดไม่ซ้ำ</span></div>
        <div><b>{catalogCharacters}</b><span>ตัวละคร</span></div>
        <div><b>{catalogEvents}</b><span>อีเวนต์</span></div>
        <p>
          <strong>แยกประเภทจากช่อง CATEGORY ทางการโดยตรง</strong>
          ไม่เดาจากรูป ตำแหน่ง หรือค่าสเตตัส—การ์ดตัวละครบางใบอาจมีค่า “—” ทุกช่อง
          และการ์ดผู้จัดการ/โค้ชบางใบอาจเป็นอีเวนต์ได้
        </p>
      </section>

      <div className="deck-layout">
        <aside className="deck-summary">
          <section className="deck-library" aria-label="คลังเด็ค">
            <div className="deck-library__head">
              <b>คลังเด็ค {decks.length}/{MAX_DECKS}</b>
              <button type="button" className="deck-library__new"
                onClick={onNewDeck} disabled={decks.length >= MAX_DECKS}>
                ＋ เด็คใหม่
              </button>
            </div>
            <div className="deck-library__slots" role="tablist">
              {decks.map((entry) => {
                const active = entry.id === activeDeckId;
                return (
                  <div key={entry.id}
                    className={"deck-slot" + (active ? " is-active" : "")}>
                    <button type="button" role="tab" aria-selected={active}
                      className="deck-slot__pick"
                      onClick={() => onSelectDeck(entry.id)}>
                      <b>{entry.name || "เด็คไม่มีชื่อ"}</b>
                      <small>{entry.cardIds.length}/{DECK_SIZE}</small>
                    </button>
                    {decks.length > 1 ? (
                      <button type="button" className="deck-slot__delete"
                        aria-label={"ลบเด็ค " + entry.name}
                        onClick={() => onDeleteDeck(entry.id)}>
                        ×
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
          <label>
            ชื่อเด็ค
            <input value={deckName} maxLength={32}
              onChange={(event) => setDeckName(event.target.value)} />
          </label>
          <div className="deck-meter">
            <div><b>{deck.length}</b><span>/{DECK_SIZE}</span></div>
            <p>{issues.length === 0
              ? "เด็คพร้อมใช้งาน"
              : deck.length < DECK_SIZE
                ? "เลือกอีก " + (DECK_SIZE - deck.length) + " ใบ"
                : issues[0]}</p>
            <i><span style={{ width: completion + "%" }} /></i>
          </div>
          <dl>
            <div><dt>ตัวละคร</dt><dd>{characters}</dd></div>
            <div><dt>อีเวนต์</dt><dd className={events > EVENT_LIMIT ? "is-invalid" : ""}>{events}/{EVENT_LIMIT}</dd></div>
            <div><dt>พลังเฉลี่ย</dt><dd>{average}</dd></div>
            <div><dt>Verified</dt><dd>{analysis.verifiedCount}/{deck.length || 0}</dd></div>
          </dl>

          <label className="settings-row deck-mode-row">
            <span>โหมด Verified</span>
            <button type="button" role="switch" aria-checked={verifiedMode}
              className={"toggle" + (verifiedMode ? " is-on" : "")}
              onClick={() => setVerifiedMode((value) => !value)}>
              <i />
            </button>
          </label>
          <p className="deck-mode-hint">
            {verifiedMode
              ? "ใช้เฉพาะการ์ดที่รองรับกติกาครบ เริ่ม Verified Match ได้"
              : "Sandbox: ทดลองการ์ดที่ยังไม่รองรับ (ผลอาจไม่ตรงกติกาทางการ)"}
          </p>

          <section className="deck-diagnostics" aria-label="วิเคราะห์เด็ค">
            <b>ความพร้อมทุกจังหวะ</b>
            <ul>
              {(["serve", "receive", "toss", "attack", "block"] as const).map((action) => (
                <li key={action}
                  className={analysis.actionCoverage[action] === 0 ? "is-missing" : ""}>
                  {ACTION_LABEL[action]} <b>{analysis.actionCoverage[action]}</b>
                </li>
              ))}
            </ul>
            {analysis.forcedLostRisk ? (
              <p className="deck-risk">⚠ เสี่ยง Lost: ขาดการ์ดบางจังหวะ</p>
            ) : (
              <p className="deck-ok">✓ เล่นได้ครบทุกจังหวะ</p>
            )}
          </section>

          <div className="deck-tools">
            <label className="deck-tools__starter">
              เริ่มจากเด็คสำเร็จรูป
              <select defaultValue="" onChange={(event) => {
                if (event.target.value) loadStarter(event.target.value);
                event.target.value = "";
              }}>
                <option value="" disabled>เลือกเด็ค…</option>
                {STARTER_DECKS.map((starter) => (
                  <option key={starter.id} value={starter.id}>
                    {starter.name} · {starter.difficulty}
                  </option>
                ))}
              </select>
            </label>
            <div className="deck-tools__io">
              <button className="text-button" onClick={handleExport}>ส่งออก JSON</button>
              <button className="text-button" onClick={() => fileRef.current?.click()}>
                นำเข้าไฟล์
              </button>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  file.text().then(handleImportText);
                  event.target.value = "";
                }} />
            </div>
            <button className="text-button" onClick={() => setDeck(createDefaultDeck())}>
              ใช้เด็คแนะนำ 40 ใบ
            </button>
          </div>
        </aside>

        <section className="collection">
          <div className="collection-toolbar">
            <div className="segmented">
              {(["all", "character", "event"] as Filter[]).map((item) => (
                <button key={item} className={filter === item ? "is-active" : ""}
                  onClick={() => {
                    setFilter(item);
                    setVisibleCount(PAGE_SIZE);
                  }}>
                  {item === "all" ? "ทั้งหมด" :
                    item === "character" ? "ตัวละคร" : "อีเวนต์"}
                </button>
              ))}
            </div>
            <label className="school-filter">
              <span className="school-filter__label">โรงเรียน</span>
              <select value={schoolFilter}
                onChange={(event) => {
                  setSchoolFilter(event.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}>
                <option value="all">ทุกโรงเรียน</option>
                {SCHOOLS.map((school) => (
                  <option key={school} value={school}>
                    {school}{SCHOOL_LABELS[school] ? ` (${SCHOOL_LABELS[school]})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="search-box">
              <span>⌕</span>
              <input value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="ค้นหาชื่อ รหัส ทีม หรือเอฟเฟกต์" />
            </label>
            <button type="button" role="switch" aria-checked={verifiedOnly}
              className={"chip-toggle" + (verifiedOnly ? " is-on" : "")}
              onClick={() => { setVerifiedOnly((value) => !value); setVisibleCount(PAGE_SIZE); }}>
              เฉพาะ Verified
            </button>
          </div>
          <p className="collection-count">พบ {filtered.length} แบบภาพ · แสดง {Math.min(visibleCount, filtered.length)} ใบ</p>
          <div className="card-grid">
            {filtered.slice(0, visibleCount).map((card) => {
              const count = counts.get(card.id) || 0;
              const max = card.kind === "event" ? EVENT_LIMIT : DECK_SIZE;
              const verified = isCardVerified(card.id);
              return (
                <CollectionCard key={card.id} card={card} count={count}
                  max={max} deckFull={deck.length >= DECK_SIZE}
                  eventLimitReached={events >= EVENT_LIMIT}
                  verified={verified}
                  blockAdd={verifiedMode && !verified}
                  onChange={(delta) => changeCount(card, delta)} />
              );
            })}
          </div>
          {visibleCount < filtered.length ? (
            <button className="load-more button button--ghost"
              onClick={() => setVisibleCount((value) => value + PAGE_SIZE)}>
              แสดงเพิ่มอีก {Math.min(PAGE_SIZE, filtered.length - visibleCount)} ใบ
            </button>
          ) : null}
        </section>
      </div>

      <div className="mobile-deck-bar">
        <div>
          <b>{deck.length}/{DECK_SIZE}</b>
          <span>{canPlay ? "เด็คพร้อมแล้ว" : issues[0] || "เด็คยังไม่พร้อม"}</span>
        </div>
        <button onClick={onPlay} disabled={!canPlay}>
          ใช้เด็คนี้
        </button>
      </div>
    </main>
  );
}

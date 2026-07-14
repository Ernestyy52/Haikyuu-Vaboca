"use client";

import { useMemo, useState } from "react";
import {
  CARDS, CARDS_BY_ID, DECK_SIZE, EVENT_LIMIT, createDefaultDeck, deckErrors, totalFor,
  type CardDefinition, type Filter,
} from "../game-data";
import { CollectionCard } from "./CollectionCard";

const PAGE_SIZE = 60;

export function DeckBuilder({
  deck, setDeck, deckName, setDeckName, onPlay,
}: {
  deck: string[];
  setDeck: (deck: string[]) => void;
  deckName: string;
  setDeckName: (name: string) => void;
  onPlay: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const counts = useMemo(() => {
    const next = new Map<string, number>();
    deck.forEach((id) => next.set(id, (next.get(id) || 0) + 1));
    return next;
  }, [deck]);
  const events = deck.filter((id) => CARDS_BY_ID.get(id)?.kind === "event").length;
  const characters = deck.length - events;
  const issues = deckErrors(deck);
  const catalogCharacters = CARDS.filter((card) => card.kind === "character").length;
  const catalogEvents = CARDS.length - catalogCharacters;
  const canonicalCards = new Set(CARDS.map((card) => card.cardNo)).size;

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return CARDS.filter((card) => {
      const typeMatch = filter === "all" || card.kind === filter;
      if (!typeMatch || !term) return typeMatch;
      return [
        card.name, card.nameJa, card.nameRuby, card.cardNo,
        card.affiliationJa, card.effectThai, card.effectSourceJa,
      ].some((value) => value?.toLocaleLowerCase().includes(term));
    });
  }, [filter, search]);

  const changeCount = (card: CardDefinition, delta: number) => {
    const current = counts.get(card.id) || 0;
    if (delta > 0) {
      if (deck.length >= DECK_SIZE) return;
      if (card.kind === "event" && events >= EVENT_LIMIT) return;
      setDeck(deck.concat(card.id));
      return;
    }
    if (!current) return;
    const index = deck.lastIndexOf(card.id);
    setDeck(deck.filter((_, itemIndex) => itemIndex !== index));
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
          disabled={issues.length > 0}>
          ใช้เด็คนี้เล่น
        </button>
      </header>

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
          </dl>
          <button className="text-button" onClick={() => setDeck(createDefaultDeck())}>
            ใช้เด็คแนะนำ 40 ใบ
          </button>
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
            <label className="search-box">
              <span>⌕</span>
              <input value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="ค้นหาชื่อ รหัส ทีม หรือเอฟเฟกต์" />
            </label>
          </div>
          <p className="collection-count">พบ {filtered.length} แบบภาพ · แสดง {Math.min(visibleCount, filtered.length)} ใบ</p>
          <div className="card-grid">
            {filtered.slice(0, visibleCount).map((card) => {
              const count = counts.get(card.id) || 0;
              const max = card.kind === "event" ? EVENT_LIMIT : DECK_SIZE;
              return (
                <CollectionCard key={card.id} card={card} count={count}
                  max={max} deckFull={deck.length >= DECK_SIZE}
                  eventLimitReached={events >= EVENT_LIMIT}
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
          <span>{issues.length === 0 ? "เด็คพร้อมแล้ว" : issues[0]}</span>
        </div>
        <button onClick={onPlay} disabled={issues.length > 0}>
          ใช้เด็คนี้
        </button>
      </div>
    </main>
  );
}

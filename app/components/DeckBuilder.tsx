"use client";

import { useMemo, useState } from "react";
import {
  CARDS, CARDS_BY_ID, DECK_SIZE, createDefaultDeck, totalFor,
  type CardDefinition, type Filter,
} from "../game-data";
import { CollectionCard } from "./CollectionCard";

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
  const counts = useMemo(() => {
    const next = new Map<string, number>();
    deck.forEach((id) => next.set(id, (next.get(id) || 0) + 1));
    return next;
  }, [deck]);
  const tactics = deck.filter((id) => CARDS_BY_ID.get(id)?.type === "tactic").length;
  const filtered = CARDS.filter((card) => {
    const typeMatch = filter === "all" || card.type === filter;
    const term = search.trim().toLowerCase();
    return typeMatch && (!term ||
      card.name.toLowerCase().includes(term) || card.nameJp.includes(term));
  });

  const changeCount = (card: CardDefinition, delta: number) => {
    const current = counts.get(card.id) || 0;
    const max = card.type === "tactic" ? 1 : Math.min(card.copies, 2);
    if (delta > 0) {
      if (deck.length >= DECK_SIZE || current >= max) return;
      if (card.type === "tactic" && tactics >= 8) return;
      setDeck(deck.concat(card.id));
      return;
    }
    const index = deck.lastIndexOf(card.id);
    if (index < 0) return;
    setDeck(deck.filter((_, itemIndex) => itemIndex !== index));
  };

  const completion = Math.min(100, Math.round((deck.length / DECK_SIZE) * 100));
  const average = Math.round(
    deck.reduce((sum, id) => sum + totalFor(CARDS_BY_ID.get(id)), 0) /
      Math.max(1, deck.length)
  );

  return (
    <main className="deck-screen page-enter">
      <header className="section-heading">
        <div>
          <p className="eyebrow">DECK BUILDER</p>
          <h1>เด็คของฉัน</h1>
          <span>เลือกการ์ด 24 ใบ · การ์ดกลยุทธ์ไม่เกิน 8 ใบ</span>
        </div>
        <button className="button button--primary" onClick={onPlay}
          disabled={deck.length !== DECK_SIZE}>
          ใช้เด็คนี้เล่น
        </button>
      </header>

      <div className="deck-layout">
        <aside className="deck-summary">
          <label>
            ชื่อเด็ค
            <input value={deckName} maxLength={24}
              onChange={(event) => setDeckName(event.target.value)} />
          </label>
          <div className="deck-meter">
            <div><b>{deck.length}</b><span>/{DECK_SIZE}</span></div>
            <p>{deck.length === DECK_SIZE
              ? "เด็คพร้อมใช้งาน"
              : "เลือกอีก " + (DECK_SIZE - deck.length) + " ใบ"}</p>
            <i><span style={{ width: completion + "%" }} /></i>
          </div>
          <dl>
            <div><dt>ผู้เล่น</dt><dd>{deck.length - tactics}</dd></div>
            <div><dt>กลยุทธ์</dt><dd>{tactics}/8</dd></div>
            <div><dt>พลังเฉลี่ย</dt><dd>{average}</dd></div>
          </dl>
          <button className="text-button" onClick={() => setDeck(createDefaultDeck())}>
            คืนค่าเด็คแนะนำ
          </button>
        </aside>

        <section className="collection">
          <div className="collection-toolbar">
            <div className="segmented">
              {(["all", "player", "tactic"] as Filter[]).map((item) => (
                <button key={item} className={filter === item ? "is-active" : ""}
                  onClick={() => setFilter(item)}>
                  {item === "all" ? "ทั้งหมด" :
                    item === "player" ? "ผู้เล่น" : "กลยุทธ์"}
                </button>
              ))}
            </div>
            <label className="search-box">
              <span>⌕</span>
              <input value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="ค้นหาชื่อการ์ด" />
            </label>
          </div>
          <div className="card-grid">
            {filtered.map((card) => {
              const count = counts.get(card.id) || 0;
              const max = card.type === "tactic" ? 1 : Math.min(card.copies, 2);
              return (
                <CollectionCard key={card.id} card={card} count={count}
                  max={max} deckFull={deck.length >= DECK_SIZE}
                  onChange={(delta) => changeCount(card, delta)} />
              );
            })}
          </div>
        </section>
      </div>

      <div className="mobile-deck-bar">
        <div>
          <b>{deck.length}/{DECK_SIZE}</b>
          <span>{deck.length === DECK_SIZE ? "เด็คพร้อมแล้ว" : "กำลังจัดเด็ค"}</span>
        </div>
        <button onClick={onPlay} disabled={deck.length !== DECK_SIZE}>
          ใช้เด็คนี้
        </button>
      </div>
    </main>
  );
}

"use client";

import { useMemo, useState } from "react";
import { isCardVerified } from "@/lib/game-engine";
import { CARDS } from "../game-data";
import { assetUrl } from "../asset-url";

const PAGE_SIZE = 60;

export function CollectionScreen() {
  const [query, setQuery] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const cards = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return CARDS.filter((card) => {
      if (verifiedOnly && !isCardVerified(card.id)) return false;
      if (!needle) return true;
      return (
        card.name.toLowerCase().includes(needle) ||
        String(card.cardNo).toLowerCase().includes(needle) ||
        String(card.nameJa ?? "").toLowerCase().includes(needle)
      );
    });
  }, [query, verifiedOnly]);

  const verifiedCount = useMemo(
    () => CARDS.filter((card) => isCardVerified(card.id)).length,
    [],
  );

  return (
    <main className="collection-screen page-enter">
      <header className="section-heading section-heading--center">
        <div>
          <p className="eyebrow">COLLECTION</p>
          <h1>คลังการ์ดทั้งหมด</h1>
          <span>
            {CARDS.length} ใบ · รองรับกติกาครบ (Verified) {verifiedCount} ใบ
          </span>
        </div>
      </header>

      <div className="collection-toolbar">
        <input
          type="search"
          placeholder="ค้นหาชื่อหรือรหัสการ์ด"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setVisibleCount(PAGE_SIZE); }}
          aria-label="ค้นหาการ์ด"
        />
        <button
          type="button"
          role="switch"
          aria-checked={verifiedOnly}
          className={"chip-toggle" + (verifiedOnly ? " is-on" : "")}
          onClick={() => { setVerifiedOnly((value) => !value); setVisibleCount(PAGE_SIZE); }}
        >
          เฉพาะ Verified
        </button>
      </div>

      <p className="collection-count" aria-live="polite">
        พบ {cards.length} ใบ · แสดง {Math.min(visibleCount, cards.length)} ใบ
      </p>

      <div className="collection-browse-grid">
        {cards.slice(0, visibleCount).map((card) => {
          const verified = isCardVerified(card.id);
          return (
            <article key={card.id} className="browse-card">
              <div className="browse-card__image">
                <img src={assetUrl(card.file)} alt={"การ์ด " + card.nameJa} loading="lazy"
                  onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />
                <span
                  className={"pool-badge " + (verified ? "pool-badge--verified" : "pool-badge--sandbox")}
                  title={verified ? "รองรับกติกาครบ ใช้ใน Verified Match ได้" : "ยังไม่รองรับ ใช้ได้เฉพาะ Sandbox"}
                >
                  {verified ? "✓ Verified" : "Sandbox"}
                </span>
              </div>
              <div className="browse-card__body">
                <b>{card.name}</b>
                <span>{card.cardNo} · {card.kind === "character" ? "ตัวละคร" : "อีเวนต์"}</span>
              </div>
            </article>
          );
        })}
      </div>

      {visibleCount < cards.length ? (
        <button className="load-more button button--ghost"
          onClick={() => setVisibleCount((value) => value + PAGE_SIZE)}>
          แสดงเพิ่มอีก {Math.min(PAGE_SIZE, cards.length - visibleCount)} ใบ
        </button>
      ) : null}
    </main>
  );
}

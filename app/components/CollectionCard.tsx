"use client";

import type { CardDefinition } from "../game-data";

export function CollectionCard({
  card, count, max, deckFull, onChange,
}: {
  card: CardDefinition;
  count: number;
  max: number;
  deckFull: boolean;
  onChange: (delta: number) => void;
}) {
  return (
    <article className={"collection-card" + (count ? " is-selected" : "")}>
      <div className="collection-image">
        <img src={card.file} alt={"การ์ด " + card.name} loading="lazy" />
        <span className={"type-chip type-chip--" + card.type}>
          {card.type === "player" ? "ผู้เล่น" : "กลยุทธ์"}
        </span>
        {count ? <b className="copy-count">×{count}</b> : null}
      </div>
      <div className="collection-body">
        <p>{card.nameJp}</p>
        <h3>{card.name}</h3>
        {card.stats ? (
          <div className="mini-stats" aria-label="ค่าพลัง">
            <span><i>ส</i>{card.stats.serve}</span>
            <span><i>ร</i>{card.stats.receive}</span>
            <span><i>ซ</i>{card.stats.set}</span>
            <span><i>จ</i>{card.stats.attack}</span>
            <span><i>บ</i>{card.stats.block}</span>
          </div>
        ) : <div className="tactic-label">ACTION CARD</div>}
        <p className="effect-copy">{card.effectThai}</p>
        <div className="card-counter">
          <button
            onClick={() => onChange(-1)}
            disabled={!count}
            aria-label={"นำ " + card.name + " ออกจากเด็ค"}
          >
            −
          </button>
          <span>{count}/{max}</span>
          <button
            onClick={() => onChange(1)}
            disabled={count >= max || deckFull}
            aria-label={"เพิ่ม " + card.name + " เข้าเด็ค"}
          >
            ＋
          </button>
        </div>
      </div>
    </article>
  );
}

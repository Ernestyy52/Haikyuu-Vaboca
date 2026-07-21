"use client";

import type { CardDefinition } from "../game-data";
import { assetUrl } from "../asset-url";

const statText = (value: number | null) => value === null ? "—" : String(value);

export function CollectionCard({
  card, count, max, deckFull, eventLimitReached, onChange, verified, blockAdd,
}: {
  card: CardDefinition;
  count: number;
  max: number;
  deckFull: boolean;
  eventLimitReached: boolean;
  onChange: (delta: number) => void;
  verified?: boolean;
  blockAdd?: boolean;
}) {
  const cannotAdd =
    blockAdd || count >= max || deckFull || (card.kind === "event" && eventLimitReached);
  return (
    <article className={"collection-card" + (count ? " is-selected" : "")}>
      <div className="collection-image">
        <img src={assetUrl(card.file)} alt={"การ์ด " + card.nameJa} loading="lazy" />
        <span className={"type-chip type-chip--" + card.kind}>
          {card.kind === "character" ? "ตัวละคร" : "อีเวนต์"}
        </span>
        {verified !== undefined ? (
          <span
            className={"pool-badge " + (verified ? "pool-badge--verified" : "pool-badge--sandbox")}
            title={verified ? "ใช้ใน Verified Match ได้" : "ใช้ได้เฉพาะ Sandbox"}
          >
            {verified ? "✓ Verified" : "Sandbox"}
          </span>
        ) : (
          <span className="verified-chip" title="ประเภทจากฐานข้อมูลทางการ">✓ ทางการ</span>
        )}
        {count ? <b className="copy-count">×{count}</b> : null}
      </div>
      <div className="collection-body">
        <p>{card.cardNo} · {card.rarity} · {card.affiliationJa || card.setCode}</p>
        <h3>{card.nameJa}</h3>
        <span className="roman-name">{card.name}</span>
        {card.stats ? (
          <div className="mini-stats" aria-label="ค่าพลัง">
            <span><i>เสิร์ฟ</i>{statText(card.stats.serve)}</span>
            <span><i>บล็อก</i>{statText(card.stats.block)}</span>
            <span><i>รับ</i>{statText(card.stats.receive)}</span>
            <span><i>เซต</i>{statText(card.stats.toss)}</span>
            <span><i>ตบ</i>{statText(card.stats.attack)}</span>
          </div>
        ) : <div className="event-label">EVENT CARD · {card.timingLabelsThai.join(" / ") || "ดูจังหวะบนการ์ด"}</div>}
        {card.timingLabelsThai.length ? (
          <div className="timing-chips" aria-label="จังหวะใช้การ์ด">
            {card.timingLabelsThai.map((timing) => <span key={timing}>{timing}</span>)}
          </div>
        ) : null}
        <p className="effect-copy">{card.effectPlainThai}</p>
        <details className="card-rules">
          <summary>อ่านเอฟเฟกต์ฉบับเต็ม</summary>
          <strong>คำแปลไทย</strong>
          <p>{card.effectThai}</p>
          {card.annotationThai ? (
            <>
              <strong>คำอธิบายคีย์เวิร์ด</strong>
              <p>{card.annotationThai}</p>
            </>
          ) : null}
          <strong>ต้นฉบับญี่ปุ่น</strong>
          <p lang="ja">{card.effectSourceJa}</p>
          {card.annotationSourceJa && card.annotationSourceJa !== "-" ? (
            <p lang="ja">{card.annotationSourceJa}</p>
          ) : null}
          <small>ประเภท: {card.officialCategory} · แปลช่วยอ่านพร้อมเก็บต้นฉบับเพื่อตรวจเทียบ</small>
        </details>
        <div className="card-counter">
          <button
            onClick={() => onChange(-1)}
            disabled={!count}
            aria-label={"นำ " + card.nameJa + " ออกจากเด็ค"}
          >
            −
          </button>
          <span>{count}</span>
          <button
            onClick={() => onChange(1)}
            disabled={cannotAdd}
            aria-label={"เพิ่ม " + card.nameJa + " เข้าเด็ค"}
          >
            ＋
          </button>
        </div>
      </div>
    </article>
  );
}

"use client";

import { cardForInstance } from "../game-data";
import { assetUrl } from "../asset-url";

const statText = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : String(value);

/**
 * Zoomed read-out of a single card, shown in the match's top-right corner while
 * the player hovers/focuses a card in hand. Read-only: it never issues commands.
 */
export function CardPreview({
  cardId,
}: {
  cardId: string | null | undefined;
}) {
  const card = cardForInstance(cardId ? { cardId } : null);
  if (!card) return null;

  return (
    <aside className="card-preview" aria-live="polite" aria-label="รายละเอียดการ์ด">
      <div className="card-preview__image">
        <img
          src={assetUrl(card.file)}
          alt={"การ์ด " + card.nameJa}
          onError={(event) => {
            event.currentTarget.style.visibility = "hidden";
          }}
        />
        <span className={"type-chip type-chip--" + card.kind}>
          {card.kind === "character" ? "ตัวละคร" : "อีเวนต์"}
        </span>
      </div>
      <div className="card-preview__body">
        <p className="card-preview__meta">
          {card.cardNo} · {card.rarity}
          {card.affiliationJa && card.affiliationJa !== "-" ? " · " + card.affiliationJa : ""}
        </p>
        <h3>{card.nameJa}</h3>
        <span className="card-preview__roman">{card.name}</span>

        {card.stats ? (
          <div className="card-preview__stats" aria-label="ค่าพลัง">
            <span><i>เสิร์ฟ</i>{statText(card.stats.serve)}</span>
            <span><i>บล็อก</i>{statText(card.stats.block)}</span>
            <span><i>รับ</i>{statText(card.stats.receive)}</span>
            <span><i>เซต</i>{statText(card.stats.toss)}</span>
            <span><i>ตบ</i>{statText(card.stats.attack)}</span>
          </div>
        ) : (
          <div className="card-preview__event">
            EVENT · {card.timingLabelsThai.join(" / ") || "ดูจังหวะบนการ์ด"}
          </div>
        )}

        {card.timingLabelsThai.length ? (
          <div className="card-preview__timing" aria-label="จังหวะใช้การ์ด">
            {card.timingLabelsThai.map((timing) => (
              <span key={timing}>{timing}</span>
            ))}
          </div>
        ) : null}

        {card.effectThai ? (
          <p className="card-preview__effect">{card.effectThai}</p>
        ) : null}
      </div>
    </aside>
  );
}

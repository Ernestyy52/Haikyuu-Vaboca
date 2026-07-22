"use client";

import { useState, type CSSProperties } from "react";
import {
  legalCard,
  type GameCommand,
  type MatchState,
  type PlayerKey,
  type PlayerState,
} from "@/lib/game-engine";
import { PHASE_LABEL, cardForInstance } from "../game-data";
import { MatchCard } from "./MatchCard";

export function PlayerHand({
  match, playerKey, me, myTurn, onCommand, onHoverCard,
}: {
  match: MatchState;
  playerKey: PlayerKey;
  me: PlayerState;
  myTurn: boolean;
  onCommand: (command: GameCommand) => void;
  onHoverCard?: (cardId: string | null) => void;
}) {
  const state = match;
  const hand = (me.hand || []) as Array<{ uid: string; cardId: string }>;
  const choice = state.pendingChoice?.player === playerKey
    ? state.pendingChoice
    : null;
  const [selection, setSelection] = useState<{
    choiceId: string;
    uids: string[];
  }>({ choiceId: "", uids: [] });
  const selected =
    choice && selection.choiceId === choice.id ? selection.uids : [];

  if (choice) {
    const source =
      choice.kind === "recover"
        ? (me.discard || [])
        : hand;
    const candidates = source
      .filter((card) => choice.candidateUids.includes(card.uid));
    const toggle = (uid: string) => {
      setSelection((current) => {
        const currentUids =
          current.choiceId === choice.id ? current.uids : [];
        const uids = currentUids.includes(uid)
          ? currentUids.filter((item) => item !== uid)
          : currentUids.length >= choice.max
            ? currentUids
            : [...currentUids, uid];
        return { choiceId: choice.id, uids };
      });
    };
    const ready = selected.length >= choice.min && selected.length <= choice.max;

    return (
      <section className="choice-panel" aria-label="ตัวเลือกจากเอฟเฟกต์">
        <div>
          <b>{choice.kind === "recover" ? "เลือกการ์ดกลับขึ้นมือ" : "เลือกการ์ดทิ้ง"}</b>
          <small>เลือก {choice.min}-{choice.max} ใบ แล้วกดยืนยัน</small>
        </div>
        <div className="choice-cards">
          {candidates.map((instance) => (
            <button
              key={instance.uid}
              className={selected.includes(instance.uid) ? "is-selected" : ""}
              onClick={() => toggle(instance.uid)}
            >
              <MatchCard instance={instance} />
            </button>
          ))}
        </div>
        <button
          className="choice-confirm"
          disabled={!ready}
          onClick={() => onCommand({
            type: "resolveChoice",
            choiceId: choice.id,
            cardUids: selected,
          })}
        >
          ยืนยัน ({selected.length})
        </button>
      </section>
    );
  }

  return (
    <section className="hand-panel">
      <div className="hand-meta">
        <div className="player-badge">
          <span>{playerKey.toUpperCase()}</span>
          <div>
            <b>{me.name || "ผู้เล่น"}</b>
            <small>
              กอง {me.hiddenDeckCount ?? me.deck?.length ?? 0}
              {" · "}ทิ้ง {me.discard?.length ?? 0}
            </small>
          </div>
        </div>
        <div className={"turn-hint" + (myTurn ? " is-ready" : "")}>
          {myTurn
            ? "เลือกการ์ดเพื่อ " + (PHASE_LABEL[state.phase] || state.phase)
            : "กำลังรอคู่แข่ง…"}
        </div>
      </div>
      <div className="hand-scroll" role="group" aria-label="การ์ดในมือ">
        {hand.map((instance, index) => {
          const card = cardForInstance(instance);
          const canPlay = myTurn && legalCard(match, playerKey, instance);
          return (
            <button
              className={"hand-card" + (canPlay ? " can-play" : "")}
              key={instance.uid}
              onClick={() => canPlay && onCommand({ type: "playCard", uid: instance.uid })}
              aria-disabled={!canPlay}
              style={{ "--order": index } as CSSProperties}
              onMouseEnter={() => onHoverCard?.(instance.cardId)}
              onMouseLeave={() => onHoverCard?.(null)}
              onFocus={() => onHoverCard?.(instance.cardId)}
              onBlur={() => onHoverCard?.(null)}
            >
              <MatchCard instance={instance} />
              {card ? (
                <span className="hand-effect">{card.effectThai}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}

"use client";

import type { CSSProperties } from "react";
import { legalCard, type MatchState, type PlayerKey } from "@/lib/game-engine";
import { PHASE_LABEL, cardForInstance } from "../game-data";
import { MatchCard } from "./MatchCard";

export function PlayerHand({
  match, playerKey, me, myTurn, onPlay,
}: {
  match: MatchState;
  playerKey: PlayerKey;
  me: Record<string, any>;
  myTurn: boolean;
  onPlay: (uid: string) => void;
}) {
  const state = match as MatchState & Record<string, any>;
  const hand = (me.hand || []) as Array<{ uid: string; cardId: string }>;
  return (
    <section className="hand-panel">
      <div className="hand-meta">
        <div className="player-badge">
          <span>{playerKey.toUpperCase()}</span>
          <div>
            <b>{me.name || "ผู้เล่น"}</b>
            <small>
              กอง {me.hiddenDeckCount ?? me.deck?.length ?? 0}
              {" · "}
              ทิ้ง {me.discard?.length ?? 0}
            </small>
          </div>
        </div>
        <div className={"turn-hint" + (myTurn ? " is-ready" : "")}>
          {myTurn
            ? "เลือกการ์ดเพื่อ " + (PHASE_LABEL[state.phase] || state.phase)
            : "กำลังรอคู่แข่ง…"}
        </div>
      </div>
      <div className="hand-scroll" role="list" aria-label="การ์ดในมือ">
        {hand.map((instance, index) => {
          const card = cardForInstance(instance);
          let canPlay = myTurn;
          try {
            canPlay = canPlay && legalCard(match, playerKey, instance);
          } catch {
            canPlay = myTurn;
          }
          return (
            <button
              className={"hand-card" + (canPlay ? " can-play" : "")}
              key={instance.uid}
              onClick={() => canPlay && onPlay(instance.uid)}
              disabled={!canPlay}
              style={{ "--order": index } as CSSProperties}
              role="listitem"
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

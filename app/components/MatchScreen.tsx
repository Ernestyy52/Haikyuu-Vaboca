"use client";

import { type MatchState, type PlayerKey } from "@/lib/game-engine";
import { CourtView } from "./CourtView";
import { PlayerHand } from "./PlayerHand";

export function MatchScreen({
  match, playerKey, online, connection, onPlay, onExit,
}: {
  match: MatchState;
  playerKey: PlayerKey;
  online: boolean;
  connection: string;
  onPlay: (uid: string) => void;
  onExit: () => void;
}) {
  const state = match as MatchState & Record<string, any>;
  const opponentKey: PlayerKey = playerKey === "p1" ? "p2" : "p1";
  const me = state.players[playerKey] as Record<string, any>;
  const opponent = state.players[opponentKey] as Record<string, any>;
  const winner = state.winner as PlayerKey | null;
  const myTurn = state.activePlayer === playerKey && !winner;

  return (
    <main className="match-screen">
      <header className="match-topbar">
        <button className="match-exit" onClick={onExit}
          aria-label="ออกจากการแข่งขัน">
          ×
        </button>
        <div className="connection">
          <i className={online ? "is-online" : ""} />
          {online ? connection : "AI MATCH"}
        </div>
        <div className="set-label">SET {state.setNumber || 1}</div>
      </header>

      <section className="opponent-row">
        <div className="player-badge player-badge--opponent">
          <span>{opponentKey.toUpperCase()}</span>
          <div>
            <b>{opponent.name || "คู่แข่ง"}</b>
            <small>
              {opponent.hiddenHandCount ?? opponent.hand?.length ?? 0} ใบในมือ
              {" · "}กอง {opponent.hiddenDeckCount ?? opponent.deck?.length ?? 0}
            </small>
          </div>
        </div>
        <div className="scoreboard">
          <div><small>เซต</small><b>{opponent.setsWon || 0}</b></div>
          <strong>{opponent.score || 0}</strong>
          <span>:</span>
          <strong>{me.score || 0}</strong>
          <div><small>เซต</small><b>{me.setsWon || 0}</b></div>
        </div>
      </section>

      <CourtView state={state} myTurn={myTurn} />
      <PlayerHand match={match} playerKey={playerKey}
        me={me} myTurn={myTurn} onPlay={onPlay} />

      {winner ? (
        <div className="result-overlay">
          <section>
            <span className="result-kicker">
              {winner === playerKey ? "VICTORY" : "MATCH OVER"}
            </span>
            <h1>
              {winner === playerKey
                ? "ชัยชนะเป็นของคุณ!"
                : "คู่แข่งชนะการแข่งขัน"}
            </h1>
            <p>
              ผลการแข่งขัน {me.setsWon || 0} - {opponent.setsWon || 0} เซต
            </p>
            <button className="button button--primary button--large" onClick={onExit}>
              กลับหน้าหลัก
            </button>
          </section>
        </div>
      ) : null}
    </main>
  );
}

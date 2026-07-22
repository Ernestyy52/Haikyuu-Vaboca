"use client";

import { useState } from "react";
import {
  getLegalCommands,
  type GameCommand,
  type MatchState,
  type PlayerKey,
} from "@/lib/game-engine";
import { describeMatch } from "@/lib/view-model";
import { CourtView } from "./CourtView";
import { PlayerHand } from "./PlayerHand";

export function MatchScreen({
  match, playerKey, online, connection, onCommand, onExit, onRematch, onChangeDeck,
  tutorial = false,
}: {
  match: MatchState;
  playerKey: PlayerKey;
  online: boolean;
  connection: string;
  onCommand: (command: GameCommand) => void;
  onExit: () => void;
  onRematch?: () => void;
  onChangeDeck?: () => void;
  tutorial?: boolean;
}) {
  const state = match;
  const view = describeMatch(state, playerKey);
  const [logOpen, setLogOpen] = useState(false);
  const opponentKey: PlayerKey = playerKey === "p1" ? "p2" : "p1";
  const me = state.players[playerKey];
  const opponent = state.players[opponentKey];
  const winner = state.winner as PlayerKey | null;
  const myTurn = state.activePlayer === playerKey && !winner;
  const commands = myTurn ? getLegalCommands(match, playerKey) : [];
  const pendingChoice = state.pendingChoice?.player === playerKey;
  const playCommands = commands.filter((command) => command.type === "playCard");
  const canFinishBlock = commands.some((command) => command.type === "finishBlock");
  const canDeclareLost = commands.some((command) => command.type === "lost");
  // §5-6-2: Block is legal only against an incoming Attack; never offer it
  // otherwise. The engine is the single source of truth for this.
  const canChooseBlock = commands.some(
    (command) => command.type === "chooseDefense" && command.route === "block",
  );
  const mySetCards = me.hiddenSetCardCount ?? me.setCards?.length ?? 0;
  const opponentSetCards =
    opponent.hiddenSetCardCount ?? opponent.setCards?.length ?? 0;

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
        <div className="set-label">RALLY {state.rally || 1}</div>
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
        <div className="scoreboard" aria-label="สถานะ Lost และ Set Card">
          <div><small>SET CARD</small><b>{opponentSetCards}</b></div>
          <strong>{opponent.lostSets || 0}</strong>
          <span>LOST</span>
          <strong>{me.lostSets || 0}</strong>
          <div><small>SET CARD</small><b>{mySetCards}</b></div>
        </div>
      </section>

      <CourtView state={state} myTurn={myTurn} />

      <section className={"match-info" + (tutorial ? " match-info--coach" : "")} aria-live="polite">
        {tutorial ? <span className="match-info__badge">โค้ช</span> : null}
        <p className="match-info__hint">{view.instruction}</p>
        <div className="match-info__stats">
          <span>แต้มบุก <b>{view.offensePower}</b></span>
          {state.phase === "block" ? (
            <span>พลังบล็อก <b>{view.defenseProgress}</b></span>
          ) : null}
        </div>
      </section>

      <section className="match-log">
        <button
          type="button"
          className="match-log__toggle"
          aria-expanded={logOpen}
          onClick={() => setLogOpen((open) => !open)}
        >
          {logOpen ? "ซ่อนบันทึกการเล่น" : "ดูบันทึกการเล่น"}
        </button>
        {logOpen ? (
          <ol className="match-log__list">
            {state.events.slice(-12).map((event, index) => (
              <li key={state.events.length - 12 + index}>{event.message}</li>
            ))}
          </ol>
        ) : null}
      </section>

      {myTurn && !pendingChoice ? (
        <section className="match-controls" aria-label="คำสั่งการแข่งขัน">
          {state.phase === "defense" ? (
            <>
              <b>{canChooseBlock ? "เลือกแนวรับ" : "บอลนี้ต้องรับเท่านั้น"}</b>
              <button onClick={() => onCommand({ type: "chooseDefense", route: "receive" })}>
                รับบอล + จั่ว 1
              </button>
              {canChooseBlock ? (
                <button onClick={() => onCommand({ type: "chooseDefense", route: "block" })}>
                  บล็อก
                </button>
              ) : null}
            </>
          ) : null}
          {state.phase === "draw" ? (
            <button className="is-primary" onClick={() => onCommand({ type: "pass" })}>
              จั่วแล้ว · ไปจังหวะรับบอล
            </button>
          ) : null}
          {state.phase === "block" ? (
            <>
              <b>
                Block {state.pending?.blockPower || 0} / พลังบุก {state.pending?.offensePower || 0}
              </b>
              <button
                className="is-primary"
                disabled={!canFinishBlock}
                onClick={() => onCommand({ type: "finishBlock" })}
              >
                {canFinishBlock ? "ยืนยันพลัง Block" : "ลง Character ฝั่ง Block ก่อน"}
              </button>
            </>
          ) : null}
          {canDeclareLost && playCommands.length === 0 && state.phase !== "defense" ? (
            <button
              className="is-danger"
              onClick={() => onCommand({ type: "lost", reason: "ไม่มี Character ที่ใช้ในจังหวะนี้" })}
            >
              ประกาศ LOST
            </button>
          ) : null}
        </section>
      ) : null}

      <PlayerHand
        match={match}
        playerKey={playerKey}
        me={me}
        myTurn={myTurn}
        onCommand={onCommand}
      />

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
              LOST {me.lostSets || 0} - {opponent.lostSets || 0}
              {" · "}แพ้เมื่อ LOST ครบ 3 ครั้ง
            </p>

            {state.setHistory && state.setHistory.length > 0 ? (
              <ol className="result-history" aria-label="ประวัติการเสีย Set">
                {state.setHistory.map((set) => (
                  <li key={set.setNumber}>
                    <b>เซต {set.setNumber}</b>
                    <span>
                      {(set.winner === playerKey ? me.name : opponent.name) || set.winner}{" "}
                      ชนะ · {set.reason}
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}

            {state.events && state.events.length > 0 ? (
              <ul className="result-rally" aria-label="เหตุการณ์สำคัญท้ายเกม">
                {state.events.slice(-4).map((event, index) => (
                  <li key={state.events.length - 4 + index}>{event.message}</li>
                ))}
              </ul>
            ) : null}

            <div className="result-actions">
              {onRematch ? (
                <button className="button button--primary button--large" onClick={onRematch}>
                  แข่งใหม่อีกครั้ง
                </button>
              ) : null}
              {onChangeDeck ? (
                <button className="button button--ghost" onClick={onChangeDeck}>
                  เปลี่ยนเด็ค
                </button>
              ) : null}
              <button className="button button--ghost" onClick={onExit}>
                กลับหน้าหลัก
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}

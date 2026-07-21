"use client";

import { useState } from "react";
import { DECK_SIZE, deckErrors, type AiStyle, type Difficulty } from "../game-data";
import { AppMark } from "./Shell";
import { AiSetup } from "./AiSetup";
import { OnlineSetup } from "./OnlineSetup";

export function PlayScreen({
  deck, deckName, onStartAi, onCreateRoom, onJoinRoom, busy, error,
  onlineEnabled = true,
}: {
  deck: string[];
  deckName: string;
  onStartAi: (style: AiStyle, difficulty: Difficulty) => void;
  onCreateRoom: (name: string) => void;
  onJoinRoom: (code: string, name: string) => void;
  busy: boolean;
  error: string;
  onlineEnabled?: boolean;
}) {
  const [mode, setMode] = useState<"ai" | "online">("ai");
  const [style, setStyle] = useState<AiStyle>("quick");
  const [difficulty, setDifficulty] = useState<Difficulty>("pro");
  const issues = deckErrors(deck);
  const ready = issues.length === 0;

  return (
    <main className="play-screen page-enter">
      <header className="section-heading section-heading--center">
        <div>
          <p className="eyebrow">MATCH SETUP</p>
          <h1>เลือกคู่แข่ง</h1>
          <span>เด็คที่ใช้: {deckName} · {deck.length}/{DECK_SIZE} ใบ</span>
        </div>
      </header>

      {!ready ? (
        <section className="empty-state">
          <AppMark />
          <h2>เด็คยังไม่พร้อม</h2>
          <p>{issues[0] || "กลับไปตรวจเด็คก่อนเริ่มการแข่งขัน"}</p>
        </section>
      ) : (
        <section className="match-setup">
          <div className="mode-tabs">
            <button className={mode === "ai" ? "is-active" : ""}
              onClick={() => setMode("ai")}>
              <b>AI</b><span>เล่นคนเดียว</span>
            </button>
            <button className={mode === "online" ? "is-active" : ""}
              onClick={() => setMode("online")}>
              <b>2P</b><span>ผู้เล่นออนไลน์</span>
            </button>
          </div>

          {mode === "ai" ? (
            <AiSetup style={style} setStyle={setStyle}
              difficulty={difficulty} setDifficulty={setDifficulty}
              onStart={() => onStartAi(style, difficulty)} />
          ) : onlineEnabled ? (
            <OnlineSetup busy={busy} error={error}
              onCreate={onCreateRoom} onJoin={onJoinRoom} />
          ) : (
            <section className="empty-state" aria-live="polite">
              <AppMark />
              <h2>โหมดออนไลน์ — เร็ว ๆ นี้</h2>
              <p>ตอนนี้เล่นกับ AI ได้เต็มรูปแบบ ระบบแข่งออนไลน์กับผู้เล่นจริงกำลังพัฒนา</p>
            </section>
          )}
        </section>
      )}
    </main>
  );
}

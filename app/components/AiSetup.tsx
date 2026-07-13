"use client";

import { AI_PRESETS, type AiStyle, type Difficulty } from "../game-data";

export function AiSetup({
  style, setStyle, difficulty, setDifficulty, onStart,
}: {
  style: AiStyle;
  setStyle: (style: AiStyle) => void;
  difficulty: Difficulty;
  setDifficulty: (difficulty: Difficulty) => void;
  onStart: () => void;
}) {
  return (
    <>
      <div className="ai-grid">
        {AI_PRESETS.map((preset) => (
          <button key={preset.id}
            className={"ai-card" + (style === preset.id ? " is-selected" : "")}
            onClick={() => setStyle(preset.id)}>
            <span className="ai-mark">{preset.mark}</span>
            <p>{preset.kicker}</p>
            <h2>{preset.name}</h2>
            <span>{preset.description}</span>
            <i>{style === preset.id ? "✓ เลือกแล้ว" : "เลือกเด็คนี้"}</i>
          </button>
        ))}
      </div>
      <div className="difficulty-row">
        <div>
          <p>ระดับ AI</p>
          <span>ความแม่นยำในการเลือกการ์ด</span>
        </div>
        <div className="segmented segmented--wide">
          <button className={difficulty === "rookie" ? "is-active" : ""}
            onClick={() => setDifficulty("rookie")}>
            มือใหม่
          </button>
          <button className={difficulty === "pro" ? "is-active" : ""}
            onClick={() => setDifficulty("pro")}>
            โปร
          </button>
          <button className={difficulty === "champion" ? "is-active" : ""}
            onClick={() => setDifficulty("champion")}>
            แชมป์
          </button>
        </div>
        <button className="button button--primary button--large" onClick={onStart}>
          เริ่มแข่งกับ AI
        </button>
      </div>
    </>
  );
}

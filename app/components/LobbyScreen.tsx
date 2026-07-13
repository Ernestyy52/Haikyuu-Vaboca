"use client";
import type { MatchState, PlayerKey } from "@/lib/game-engine";

export interface OnlineRoom {
  code: string;
  token: string;
  playerKey: PlayerKey;
  status: "waiting" | "active" | "finished";
  version: number;
  match?: MatchState;
  hostName?: string;
  guestName?: string;
}

export function LobbyScreen({
  room, onCopy, onLeave,
}: {
  room: OnlineRoom;
  onCopy: () => void;
  onLeave: () => void;
}) {
  return (
    <main className="lobby-screen page-enter">
      <section className="lobby-card">
        <span className="live-pill"><i /> ONLINE LOBBY</span>
        <h1>{room.status === "waiting" ? "รอคู่แข่งเข้าร่วม" : "กำลังเตรียมสนาม"}</h1>
        <p>ส่งรหัสห้องนี้ให้เพื่อน แล้วเปิดหน้านี้ค้างไว้</p>
        <button className="room-code" onClick={onCopy} aria-label="คัดลอกรหัสห้อง">
          {room.code.split("").map((letter, index) => (
            <span key={index}>{letter}</span>
          ))}
        </button>
        <button className="copy-link" onClick={onCopy}>▣ คัดลอกรหัสห้อง</button>
        <div className="player-slots">
          <div className="is-ready">
            <span>P1</span>
            <div><b>เจ้าของห้อง</b><small>พร้อมแล้ว</small></div>
            <i>✓</i>
          </div>
          <div>
            <span>P2</span>
            <div><b>คู่แข่ง</b><small>กำลังรอเข้าร่วม…</small></div>
            <i className="loader-dot" />
          </div>
        </div>
        <button className="text-button" onClick={onLeave}>ออกจากห้อง</button>
      </section>
    </main>
  );
}

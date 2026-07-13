"use client";

import { useState } from "react";

export function OnlineSetup({
  busy, error, onCreate, onJoin,
}: {
  busy: boolean;
  error: string;
  onCreate: (name: string) => void;
  onJoin: (code: string, name: string) => void;
}) {
  const [playerName, setPlayerName] = useState("ผู้เล่น 1");
  const [roomCode, setRoomCode] = useState("");
  return (
    <div className="online-panel">
      <div className="online-intro">
        <span className="signal-mark"><i /><i /><i /></span>
        <p>ONLINE ROOM</p>
        <h2>เล่นกับเพื่อนแบบออนไลน์</h2>
        <span>สร้างห้องใหม่หรือกรอกรหัส 5 ตัวที่ได้รับจากเพื่อน</span>
      </div>
      <div className="online-forms">
        <label>
          ชื่อผู้เล่น
          <input value={playerName} maxLength={18}
            onChange={(event) => setPlayerName(event.target.value)} />
        </label>
        <button className="button button--primary"
          disabled={busy || !playerName.trim()}
          onClick={() => onCreate(playerName)}>
          {busy ? "กำลังเชื่อมต่อ…" : "สร้างห้องใหม่"}
        </button>
        <div className="or-line"><span>หรือ</span></div>
        <label>
          รหัสห้อง
          <input className="room-input" value={roomCode} maxLength={5}
            onChange={(event) =>
              setRoomCode(
                event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
              )
            }
            placeholder="A7K2Q" />
        </label>
        <button className="button button--ghost"
          disabled={busy || roomCode.length !== 5 || !playerName.trim()}
          onClick={() => onJoin(roomCode, playerName)}>
          เข้าร่วมห้อง
        </button>
        {error ? <p className="form-error">{error}</p> : null}
      </div>
    </div>
  );
}

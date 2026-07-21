"use client";

import type { Screen } from "../game-data";

export function AppMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className={"brand-mark" + (compact ? " brand-mark--compact" : "")} aria-hidden="true">
      <span>H</span><i />
    </span>
  );
}

export function TopBar({
  screen,
  onNavigate,
}: {
  screen: Screen;
  onNavigate: (screen: Screen) => void;
}) {
  if (screen === "match") return null;
  return (
    <header className="topbar">
      <button className="brand" onClick={() => onNavigate("home")} aria-label="กลับหน้าหลัก">
        <AppMark compact />
        <span>HAIKYU<small>CARD ARENA</small></span>
      </button>
      <nav className="desktop-nav" aria-label="เมนูหลัก">
        <button className={screen === "home" ? "is-active" : ""} onClick={() => onNavigate("home")}>
          หน้าหลัก
        </button>
        <button className={screen === "tutorial" ? "is-active" : ""} onClick={() => onNavigate("tutorial")}>
          บทเรียน
        </button>
        <button className={screen === "collection" ? "is-active" : ""} onClick={() => onNavigate("collection")}>
          คลังการ์ด
        </button>
        <button className={screen === "decks" ? "is-active" : ""} onClick={() => onNavigate("decks")}>
          เด็คของฉัน
        </button>
        <button className={screen === "settings" ? "is-active" : ""} onClick={() => onNavigate("settings")}>
          ตั้งค่า
        </button>
        <button className="nav-play" onClick={() => onNavigate("play")}>
          เริ่มเล่น
        </button>
      </nav>
    </header>
  );
}

export function BottomNav({
  screen,
  onNavigate,
}: {
  screen: Screen;
  onNavigate: (screen: Screen) => void;
}) {
  if (screen === "match") return null;
  return (
    <nav className="bottom-nav" aria-label="เมนูมือถือ">
      <button className={screen === "home" ? "is-active" : ""} onClick={() => onNavigate("home")}>
        <span>⌂</span>หน้าหลัก
      </button>
      <button className={screen === "collection" ? "is-active" : ""} onClick={() => onNavigate("collection")}>
        <span>▦</span>คลัง
      </button>
      <button className={screen === "decks" ? "is-active" : ""} onClick={() => onNavigate("decks")}>
        <span>▤</span>เด็ค
      </button>
      <button
        className={screen === "play" || screen === "lobby" ? "is-active" : ""}
        onClick={() => onNavigate("play")}
      >
        <span>▶</span>เล่น
      </button>
      <button className={screen === "settings" ? "is-active" : ""} onClick={() => onNavigate("settings")}>
        <span>⚙</span>ตั้งค่า
      </button>
    </nav>
  );
}

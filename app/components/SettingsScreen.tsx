"use client";

import type { AppSettings } from "@/lib/save-state";

export function SettingsScreen({
  settings, onChange, playerName, onRename,
}: {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  playerName: string;
  onRename: (name: string) => void;
}) {
  return (
    <main className="settings-screen page-enter">
      <header className="section-heading section-heading--center">
        <div>
          <p className="eyebrow">SETTINGS &amp; ABOUT</p>
          <h1>ตั้งค่าและเกี่ยวกับ</h1>
        </div>
      </header>

      <section className="settings-card">
        <h2>โปรไฟล์</h2>
        <label className="settings-row">
          <span>ชื่อผู้เล่น</span>
          <input
            type="text"
            value={playerName}
            maxLength={24}
            onChange={(event) => onRename(event.target.value)}
            aria-label="ชื่อผู้เล่น"
          />
        </label>
      </section>

      <section className="settings-card">
        <h2>การเล่น</h2>
        <label className="settings-row">
          <span>เสียงเอฟเฟกต์</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.sound}
            className={"toggle" + (settings.sound ? " is-on" : "")}
            onClick={() => onChange({ sound: !settings.sound })}
          >
            <i />
          </button>
        </label>
        <label className="settings-row">
          <span>ระดับเสียง</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.volume * 100)}
            disabled={!settings.sound}
            onChange={(event) => onChange({ volume: Number(event.target.value) / 100 })}
            aria-label="ระดับเสียง"
          />
        </label>
        <label className="settings-row">
          <span>ลดการเคลื่อนไหว</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.reducedMotion}
            className={"toggle" + (settings.reducedMotion ? " is-on" : "")}
            onClick={() => onChange({ reducedMotion: !settings.reducedMotion })}
          >
            <i />
          </button>
        </label>
      </section>

      <section className="settings-card settings-card--about">
        <h2>เกี่ยวกับ</h2>
        <p>
          HAIKYU CARD ARENA เป็นโปรเจกต์ต้นแบบที่ทำโดยแฟน เพื่อการศึกษาและไม่แสวงหากำไร
          ไม่มีส่วนเกี่ยวข้องหรือได้รับการรับรองจากเจ้าของลิขสิทธิ์ผลงานต้นฉบับหรือเกมการ์ดทางการ
          ทรัพย์สินทางปัญญาทั้งหมดเป็นของเจ้าของลิขสิทธิ์ตามกฎหมาย
        </p>
        <p className="settings-credit">
          สร้างด้วยเอนจินกติกาแบบเปิดที่ตรวจสอบได้ · โหมด Verified ใช้เฉพาะการ์ดที่รองรับกติกาครบถ้วน
        </p>
      </section>
    </main>
  );
}

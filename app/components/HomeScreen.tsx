"use client";

import { CARDS, DECK_SIZE, publicAssetPath, type Screen } from "../game-data";

export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function HomeScreen({
  deck,
  onNavigate,
  installPrompt,
  onInstall,
}: {
  deck: string[];
  onNavigate: (screen: Screen) => void;
  installPrompt: InstallPromptEvent | null;
  onInstall: () => void;
}) {
  const showcase = [CARDS[3], CARDS[20], CARDS[7]];
  return (
    <main className="home-screen page-enter">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span>NEW SEASON</span> เกมการ์ดวอลเลย์บอลออนไลน์
          </p>
          <h1>วางแผนทุกใบ<strong>ชนะทุกแต้ม</strong></h1>
          <p className="hero-lead">
            จัดเด็คในแบบของคุณ เลือกคู่แข่ง AI หลายสไตล์
            หรือส่งรหัสห้องเพื่อดวลกับเพื่อนแบบออนไลน์
          </p>
          <div className="hero-actions">
            <button className="button button--primary button--large" onClick={() => onNavigate("play")}>
              เริ่มการแข่งขัน <span>→</span>
            </button>
            <button className="button button--ghost button--large" onClick={() => onNavigate("social")}>
              Social Lobby
            </button>
            <button className="button button--ghost button--large" onClick={() => onNavigate("decks")}>
              จัดเด็ค {deck.length}/{DECK_SIZE}
            </button>
          </div>
          <div className="feature-strip">
            <div><b>{CARDS.length}</b><span>ภาพการ์ดตรวจแล้ว</span></div>
            <div><b>4</b><span>สไตล์ AI</span></div>
            <div><b>2P</b><span>ห้องออนไลน์</span></div>
          </div>
          {installPrompt ? (
            <button className="install-link" onClick={onInstall}>
              ＋ ติดตั้งเป็นแอปบนมือถือ
            </button>
          ) : null}
        </div>

        <div className="hero-visual" aria-label="ตัวอย่างการ์ด">
          <div className="court-disc"><span>ARENA</span></div>
          {showcase.map((card, index) => (
            <figure className={"hero-card hero-card--" + (index + 1)} key={card.id}>
              <img src={publicAssetPath(card.file)} alt={card.name} />
            </figure>
          ))}
          <div className="hero-score"><span>MATCH POINT</span><b>06 : 05</b></div>
        </div>
      </section>

      <section className="home-modes">
        <article>
          <span className="mode-number">01</span>
          <div>
            <p>BUILD</p><h2>จัดเด็คของคุณ</h2>
            <span>เลือก 40 ใบ ดูประเภททางการ จังหวะใช้ และเอฟเฟกต์ไทยรายใบ</span>
          </div>
          <button onClick={() => onNavigate("decks")} aria-label="ไปหน้าจัดเด็ค">→</button>
        </article>
        <article>
          <span className="mode-number">02</span>
          <div>
            <p>CHALLENGE</p><h2>เลือกเด็ค AI</h2>
            <span>บุกเร็ว กำแพงเหล็ก เสิร์ฟกดดัน หรือเล่นสมดุล</span>
          </div>
          <button onClick={() => onNavigate("play")} aria-label="ไปหน้าเลือก AI">→</button>
        </article>
        <article>
          <span className="mode-number">03</span>
          <div>
            <p>ONLINE</p><h2>สร้างห้องออนไลน์</h2>
            <span>แชร์รหัส 5 ตัวให้เพื่อน แล้วเริ่มแข่งจากมือถือได้ทันที</span>
          </div>
          <button onClick={() => onNavigate("play")} aria-label="ไปหน้าเล่นออนไลน์">→</button>
        </article>
      </section>
    </main>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { canWalkTo, cameraFor, LOBBY_MAP } from "@/lib/social/lobby-map";
import { createLocalSocialServices, getLocalSessionId } from "@/lib/social/local-services";
import type { Challenge, ChallengeSnapshot, FacingDirection, FriendSnapshot, LobbyPlayer, MatchBridgePayload, MatchType, SocialServices } from "@/lib/social/types";

const emptyFriends: FriendSnapshot = { incoming: [], outgoing: [], friends: [], blockedIds: [] };
const emptyChallenges: ChallengeSnapshot = { incoming: [], outgoing: [] };
const keySet = ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"];

export function SocialLobby({ playerName, deckName, onBack }: { playerName: string; deckName: string; onBack: () => void }) {
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);
  const [friends, setFriends] = useState<FriendSnapshot>(emptyFriends);
  const [challenges, setChallenges] = useState<ChallengeSnapshot>(emptyChallenges);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [target, setTarget] = useState<LobbyPlayer | null>(null);
  const [matchType, setMatchType] = useState<MatchType>("casual");
  const [notice, setNotice] = useState("");
  const [room, setRoom] = useState<MatchBridgePayload | null>(null);
  const [showFriends, setShowFriends] = useState(false);
  const [point, setPoint] = useState<{ x: number; y: number }>(LOBBY_MAP.spawn);
  const [viewport, setViewport] = useState({ width: 760, height: 500 });
  const [clock, setClock] = useState(() => Date.now());
  const [touch, setTouch] = useState({ x: 0, y: 0 });
  const viewportRef = useRef<HTMLDivElement>(null);
  const servicesRef = useRef<SocialServices | null>(null);
  const pointRef = useRef<{ x: number; y: number }>(LOBBY_MAP.spawn);
  const facingRef = useRef<FacingDirection>("up");
  const keysRef = useRef(new Set<string>());
  const selfId = useMemo(() => getLocalSessionId(), []);
  const selected = players.find((player) => player.id === selectedId) || null;
  const canInteract = Boolean(selected && Math.hypot(selected.x - point.x, selected.y - point.y) <= 132);
  const camera = cameraFor(point.x, point.y, viewport.width, viewport.height);

  useEffect(() => {
    const services = createLocalSocialServices(selfId, playerName.trim() || "ผู้เล่น");
    servicesRef.current = services;
    let alive = true;
    void services.presence.connect({ id: selfId, name: playerName.trim() || "ผู้เล่น", x: pointRef.current.x, y: pointRef.current.y, direction: facingRef.current, animation: "idle", status: "online", updatedAt: Date.now() });
    const stops = [
      services.presence.subscribe((value) => alive && setPlayers(value)),
      services.friends.subscribe((value) => alive && setFriends(value)),
      services.challenges.subscribe((value) => alive && setChallenges(value)),
      services.matchBridge.subscribe((value) => alive && setRoom(value)),
    ];
    return () => { alive = false; stops.forEach((stop) => stop()); services.destroy(); servicesRef.current = null; };
  }, [playerName, selfId]);

  useEffect(() => {
    const resize = () => viewportRef.current && setViewport({ width: viewportRef.current.clientWidth, height: viewportRef.current.clientHeight });
    resize(); const observer = new ResizeObserver(resize); if (viewportRef.current) observer.observe(viewportRef.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const down = (event: KeyboardEvent) => { const key = event.key.toLowerCase(); if (keySet.includes(key)) { event.preventDefault(); keysRef.current.add(key); } if (key === "escape") { setSelectedId(null); setTarget(null); } };
    const up = (event: KeyboardEvent) => keysRef.current.delete(event.key.toLowerCase());
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);
  useEffect(() => {
    let frame = 0; let previous = performance.now();
    const loop = (time: number) => {
      const keys = keysRef.current;
      const keyboard = { x: (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0), y: (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0) };
      const vector = keyboard.x || keyboard.y ? keyboard : touch;
      const length = Math.hypot(vector.x, vector.y); const x = length > 1 ? vector.x / length : vector.x; const y = length > 1 ? vector.y / length : vector.y;
      const next = { x: pointRef.current.x + x * 238 * Math.min(.05, (time - previous) / 1000), y: pointRef.current.y + y * 238 * Math.min(.05, (time - previous) / 1000) }; previous = time;
      const moving = Boolean(x || y); const pointNext = moving && canWalkTo(next.x, next.y) ? next : pointRef.current;
      const facing: FacingDirection = Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : x < 0 ? "left" : facingRef.current) : (y > 0 ? "down" : y < 0 ? "up" : facingRef.current);
      if (pointNext !== pointRef.current || facing !== facingRef.current) { pointRef.current = pointNext; facingRef.current = facing; setPoint(pointNext); servicesRef.current?.presence.updatePosition({ ...pointNext, direction: facing, animation: moving && pointNext === next ? "walk" : "idle", timestamp: Date.now() }); }
      frame = requestAnimationFrame(loop);
    }; frame = requestAnimationFrame(loop); return () => cancelAnimationFrame(frame);
  }, [touch]);
  useEffect(() => { const timer = window.setInterval(() => setClock(Date.now()), 1000); return () => window.clearInterval(timer); }, []);

  const run = (work: () => Promise<void>, success?: string) => void work().then(() => success && setNotice(success)).catch((error: unknown) => setNotice(error instanceof Error ? error.message : "ทำรายการไม่สำเร็จ"));
  const accept = (challenge: Challenge) => void servicesRef.current?.challenges.acceptChallenge(challenge.id).then((value) => { setRoom(value); setNotice("สร้างห้อง " + value.roomId + " แล้ว"); }).catch((error: unknown) => setNotice(error instanceof Error ? error.message : "รับคำท้าไม่สำเร็จ"));
  const countdown = (expiresAt: number) => "00:" + String(Math.max(0, Math.ceil((expiresAt - clock) / 1000))).padStart(2, "0");
  const friendIds = new Set(friends.friends.map((friend) => friend.id));

  return <main className="social-lobby page-enter">
    <section className="social-lobby__intro"><div><p className="eyebrow"><span>LOCAL MOCK</span> SOCIAL LOBBY</p><h1>สนามรวมพลก่อนลงแข่ง</h1><p>เดินด้วย WASD / ปุ่มลูกศร แตะผู้เล่นใกล้ตัวเพื่อชวนเป็นเพื่อนหรือท้าดวล</p></div><div className="social-lobby__actions"><button className="button button--ghost" onClick={() => setShowFriends(!showFriends)}>เพื่อน {friends.friends.length}</button><button className="button button--ghost" onClick={onBack}>กลับหน้าหลัก</button></div></section>
    <section className="social-lobby__status"><span><i className="social-status social-status--online" /> ออนไลน์ {players.length}</span><span>เด็คที่เลือก: <b>{deckName}</b></span><span className="social-lobby__mock-tag">LOCAL MOCK · ไม่ต้องมีบัญชี</span></section>
    <div className="social-lobby__play-area"><div className="social-lobby__viewport" ref={viewportRef} role="application" onClick={() => setSelectedId(null)}><div className="social-lobby__world" style={{ transform: "translate(" + -camera.x + "px, " + -camera.y + "px)" }}><div className="social-lobby__court" /><div className="social-lobby__bleachers social-lobby__bleachers--north">SPECTATOR DECK</div><div className="social-lobby__booth social-lobby__booth--left">DECK LAB</div><div className="social-lobby__booth social-lobby__booth--right">MATCH DESK</div><div className="social-lobby__spawn">WELCOME COURT</div>{players.map((player) => <button type="button" key={player.id} className={"lobby-avatar " + (player.id === selfId ? "lobby-avatar--self " : "") + "lobby-avatar--" + player.direction + " lobby-avatar--" + player.animation} style={{ left: player.x, top: player.y }} onClick={(event) => { event.stopPropagation(); if (player.id !== selfId) setSelectedId(player.id); }}><span className="lobby-avatar__marker"><i className={"social-status social-status--" + player.status} /></span><span className="lobby-avatar__body"><i /></span><b>{player.id === selfId ? "คุณ" : player.name}</b></button>)}</div></div>
      {selected && canInteract ? <aside className="player-context"><button className="player-context__close" onClick={() => setSelectedId(null)}>×</button><div className="player-context__identity"><span className="player-context__portrait"><i /></span><div><b>{selected.name}</b><small><i className={"social-status social-status--" + selected.status} /> ออนไลน์</small></div></div><p>อยู่ใกล้พอที่จะโต้ตอบ</p><div className="player-context__buttons">{friendIds.has(selected.id) ? <button onClick={() => run(() => servicesRef.current!.friends.removeFriend(selected.id), "ลบเพื่อนแล้ว")}>ลบเพื่อน</button> : <button onClick={() => run(() => servicesRef.current!.friends.sendFriendRequest(selected), "ส่งคำขอเป็นเพื่อนแล้ว")}>เพิ่มเพื่อน</button>}<button onClick={() => setTarget(selected)}>ท้าดวล</button><button onClick={() => setNotice("ข้อความสั้น: สวัสดี! พร้อมแข่งไหม?")}>ข้อความสั้น</button><button className="is-danger" onClick={() => run(() => servicesRef.current!.friends.block(selected.id), "บล็อกผู้เล่นแล้ว")}>บล็อก</button></div></aside> : null}</div>
      <div className="virtual-joystick" aria-label="จอยเคลื่อนที่">
        {([["up",0,-1],["left",-1,0],["right",1,0],["down",0,1]] as const).map(([name,x,y]) => <button key={name} className={"virtual-joystick__" + name} onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setTouch({ x, y }); }} onPointerUp={() => setTouch({ x: 0, y: 0 })} onPointerCancel={() => setTouch({ x: 0, y: 0 })}>{name === "up" ? "▲" : name === "down" ? "▼" : name === "left" ? "◀" : "▶"}</button>)}
      </div>
    {showFriends ? <aside className="social-panel social-panel--friends"><header><div><p>FRIENDS</p><h2>เพื่อนและคำขอ</h2></div><button onClick={() => setShowFriends(false)}>×</button></header>{friends.incoming.map((request) => <article key={request.id}><div><b>{request.fromName}</b><span>ต้องการเป็นเพื่อน</span></div><p><button onClick={() => run(() => servicesRef.current!.friends.acceptFriendRequest(request.id), "เพิ่มเพื่อนแล้ว")}>รับ</button><button onClick={() => run(() => servicesRef.current!.friends.declineFriendRequest(request.id))}>ปฏิเสธ</button></p></article>)}<div className="social-list"><h3>เพื่อน</h3>{friends.friends.length ? friends.friends.map((friend) => <article key={friend.id}><div><b>{friend.name}</b><span>เพื่อนของคุณ</span></div><button onClick={() => run(() => servicesRef.current!.friends.removeFriend(friend.id), "ลบเพื่อนแล้ว")}>ลบ</button></article>) : <p className="social-empty">ยังไม่มีเพื่อน ลองแตะผู้เล่นในสนาม</p>}</div></aside> : null}
    {challenges.incoming.map((challenge) => <aside className="challenge-popup" key={challenge.id}><p>คำท้าดวล · เหลือ {countdown(challenge.expiresAt)}</p><h2>{challenge.fromName}</h2><span>{challenge.matchType} · เด็ค {challenge.deckName}</span><div><button className="button button--primary" onClick={() => accept(challenge)}>รับคำท้า</button><button className="button button--ghost" onClick={() => run(() => servicesRef.current!.challenges.declineChallenge(challenge.id))}>ปฏิเสธ</button></div></aside>)}
    {challenges.outgoing.map((challenge) => <aside className="challenge-waiting" key={challenge.id}>ส่งคำท้าไปยัง <b>{challenge.toName}</b> · {countdown(challenge.expiresAt)} <button onClick={() => run(() => servicesRef.current!.challenges.cancelChallenge(challenge.id))}>ยกเลิก</button></aside>)}
    {target ? <div className="social-modal-backdrop" onMouseDown={() => setTarget(null)}><section className="social-modal" onMouseDown={(event) => event.stopPropagation()}><p>CHALLENGE</p><h2>ท้าดวลกับ {target.name}</h2><div className="social-modal__choices"><button className={matchType === "casual" ? "is-selected" : ""} onClick={() => setMatchType("casual")}><b>Casual</b><span>ห้องทดลองสำหรับเพื่อน</span></button><button className={matchType === "ranked" ? "is-selected" : ""} onClick={() => setMatchType("ranked")}><b>Ranked</b><span>แสดงผลเป็น mock เท่านั้น</span></button></div><p className="social-modal__note">ใช้เด็ค “{deckName}” · 60 วินาทีต่อเทิร์น</p><footer><button className="button button--ghost" onClick={() => setTarget(null)}>ยกเลิก</button><button className="button button--primary" onClick={() => { run(() => servicesRef.current!.challenges.sendChallenge(target, { deckName, matchType, turnTimer: 60 }), "ส่งคำท้าแล้ว"); setTarget(null); }}>ส่งคำท้า</button></footer></section></div> : null}
    {notice ? <div className="toast" role="status" onAnimationEnd={() => setNotice("")}>{notice}</div> : null}
    {room ? <aside className="match-bridge-notice"><b>ห้อง mock พร้อมแล้ว</b><span>Room: {room.roomId}</span><span>Seed: {room.seed}</span><button onClick={() => setRoom(null)}>ปิด</button><small>จะส่งต่อสู่ battle PvP เมื่อเชื่อม authoritative server</small></aside> : null}
  </main>;
}

"use client";

import { useCallback, useEffect, useState } from "react";
import {
  applyCommand,
  chooseAiCommand,
  createMatch,
  type GameCommand,
  type MatchState,
} from "@/lib/game-engine";
import {
  AI_PRESETS, CARDS_BY_ID, DECK_SIZE, DECK_STORAGE, PROFILE_STORAGE,
  buildPresetDeck, createDefaultDeck,
  type AiStyle, type Difficulty, type Screen,
} from "./game-data";
import { BottomNav, TopBar } from "./components/Shell";
import { HomeScreen, type InstallPromptEvent } from "./components/HomeScreen";
import { DeckBuilder } from "./components/DeckBuilder";
import { PlayScreen } from "./components/PlayScreen";
import { LobbyScreen, type OnlineRoom } from "./components/LobbyScreen";
import { MatchScreen } from "./components/MatchScreen";
import { assetUrl } from "./asset-url";
import {
  STORAGE_KEYS,
  deserializeMatch,
  deserializeSettings,
  serializeMatch,
  type AppSettings,
} from "@/lib/save-state";

interface MatchConfig {
  p1DeckIds: string[];
  p2DeckIds: string[];
  difficulty: Difficulty;
  aiStyle: AiStyle;
  aiName: string;
  deckName: string;
}

export default function Home() {
  const [screen, setScreen] = useState<Screen>("home");
  const [deck, setDeck] = useState<string[]>(createDefaultDeck);
  const [deckName, setDeckName] = useState("All Court 40");
  const [playerName, setPlayerName] = useState("ผู้เล่น 1");
  const [difficulty, setDifficulty] = useState<Difficulty>("pro");
  const [match, setMatch] = useState<MatchState | null>(null);
  const [matchConfig, setMatchConfig] = useState<MatchConfig | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoom | null>(null);
  const [onlineBusy, setOnlineBusy] = useState(false);
  const [onlineError, setOnlineError] = useState("");
  const [installPrompt, setInstallPrompt] =
    useState<InstallPromptEvent | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    try {
      const savedDeck = JSON.parse(localStorage.getItem(DECK_STORAGE) || "null");
      const savedProfile = JSON.parse(localStorage.getItem(PROFILE_STORAGE) || "null");
      if (Array.isArray(savedDeck?.cardIds)) {
        const validIds = savedDeck.cardIds
          .filter((id: string) => CARDS_BY_ID.has(id))
          .slice(0, DECK_SIZE);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate the saved client-only deck after mount
        setDeck(validIds);
        if (savedDeck.name) setDeckName(savedDeck.name);
      }
      if (savedProfile?.name) setPlayerName(savedProfile.name);
      setSettings(deserializeSettings(localStorage.getItem(STORAGE_KEYS.settings)));

      // Resume an in-progress AI match if the save is compatible with this build.
      const resume = deserializeMatch(localStorage.getItem(STORAGE_KEYS.match));
      if (resume.status === "ok") {
        const { record } = resume;
        setMatch(record.match);
        setMatchConfig({
          p1DeckIds: record.p1DeckIds,
          p2DeckIds: record.p2DeckIds,
          difficulty: record.difficulty as Difficulty,
          aiStyle: record.aiStyle as AiStyle,
          aiName: record.aiName,
          deckName: record.deckName,
        });
        setDifficulty(record.difficulty as Difficulty);
        setScreen("match");
      } else {
        if (resume.status === "incompatible") {
          localStorage.removeItem(STORAGE_KEYS.match);
          setToast("บันทึกเดิมใช้ไม่ได้: " + resume.reason);
        }
        const requested = new URLSearchParams(window.location.search).get("screen");
        if (requested === "play" || requested === "decks") setScreen(requested);
      }
    } catch {
      setDeck(createDefaultDeck());
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(assetUrl("sw.js"), { scope: assetUrl("") })
        .catch(() => undefined);
    }
    const captureInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", captureInstall);
    return () =>
      window.removeEventListener("beforeinstallprompt", captureInstall);
  }, []);

  useEffect(() => {
    localStorage.setItem(
      DECK_STORAGE,
      JSON.stringify({ name: deckName, cardIds: deck })
    );
  }, [deck, deckName]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist the current AI match so it can be resumed after a reload. Online
  // matches live server-side and are never written to local storage.
  useEffect(() => {
    if (onlineRoom) return;
    try {
      if (match && matchConfig) {
        localStorage.setItem(
          STORAGE_KEYS.match,
          serializeMatch({
            difficulty: matchConfig.difficulty,
            deckName: matchConfig.deckName,
            aiName: matchConfig.aiName,
            aiStyle: matchConfig.aiStyle,
            p1DeckIds: matchConfig.p1DeckIds,
            p2DeckIds: matchConfig.p2DeckIds,
            match,
          })
        );
      } else if (!match) {
        localStorage.removeItem(STORAGE_KEYS.match);
      }
    } catch {
      // Storage may be unavailable (private mode); ignore.
    }
  }, [match, matchConfig, onlineRoom]);

  useEffect(() => {
    if (!match || onlineRoom || match.status === "finished" ||
      match.activePlayer !== "p2") return;
    const timer = window.setTimeout(() => {
      setMatch((current) => {
        if (!current || current.status === "finished" ||
          current.activePlayer !== "p2") return current;
        const command = chooseAiCommand(current, "p2", difficulty);
        return command ? applyCommand(current, "p2", command) : current;
      });
    }, difficulty === "champion" ? 450 : 700);
    return () => window.clearTimeout(timer);
  }, [match, onlineRoom, difficulty]);

  const pollRoom = useCallback(async (room: OnlineRoom) => {
    if (!__ONLINE_ENABLED__) return;
    try {
      const response = await fetch(
        "/api/rooms?code=" + encodeURIComponent(room.code) +
        "&token=" + encodeURIComponent(room.token),
        { cache: "no-store" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "เชื่อมต่อห้องไม่สำเร็จ");
      }
      const next = { ...room, ...data } as OnlineRoom;
      setOnlineRoom(next);
      setOnlineError("");
      if (next.match) setMatch(next.match);
      if (next.status === "active" || next.status === "finished") {
        setScreen("match");
      }
    } catch {
      setOnlineError("การเชื่อมต่อสะดุด กำลังลองใหม่…");
    }
  }, []);

  useEffect(() => {
    if (!onlineRoom || onlineRoom.status === "finished") return;
    const timer = window.setInterval(() => pollRoom(onlineRoom), 1400);
    return () => window.clearInterval(timer);
  }, [onlineRoom, pollRoom]);

  const navigate = (next: Screen) => {
    if (next !== "match") {
      setMatch(null);
      setOnlineRoom(null);
    }
    setScreen(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startAi = (style: AiStyle, level: Difficulty) => {
    setDifficulty(level);
    const aiName = AI_PRESETS.find((item) => item.id === style)?.name || "AI";
    const p2DeckIds = buildPresetDeck(style);
    const next = createMatch(deck, p2DeckIds, {
      p1Name: playerName,
      p2Name: aiName,
      seed: Date.now(),
    });
    setMatchConfig({
      p1DeckIds: [...deck],
      p2DeckIds,
      difficulty: level,
      aiStyle: style,
      aiName,
      deckName,
    });
    setMatch(next);
    setOnlineRoom(null);
    setScreen("match");
  };

  const rematch = () => {
    if (!matchConfig) return navigate("play");
    const next = createMatch(matchConfig.p1DeckIds, matchConfig.p2DeckIds, {
      p1Name: playerName,
      p2Name: matchConfig.aiName,
      seed: Date.now(),
    });
    setDifficulty(matchConfig.difficulty);
    setMatch(next);
    setOnlineRoom(null);
    setScreen("match");
    window.scrollTo({ top: 0, behavior: settings?.reducedMotion ? "auto" : "smooth" });
  };

  const roomRequest = async (body: Record<string, unknown>) => {
    if (!__ONLINE_ENABLED__) return;
    setOnlineBusy(true);
    setOnlineError("");
    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "เชื่อมต่อห้องไม่สำเร็จ");
      }
      const room = data as OnlineRoom;
      setOnlineRoom(room);
      setPlayerName(String(body.playerName || playerName));
      localStorage.setItem(
        PROFILE_STORAGE,
        JSON.stringify({ name: body.playerName || playerName })
      );
      if (room.match) setMatch(room.match);
      setScreen(room.status === "waiting" ? "lobby" : "match");
    } catch (error) {
      setOnlineError(
        error instanceof Error ? error.message : "เชื่อมต่อห้องไม่สำเร็จ"
      );
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleCommand = async (command: GameCommand) => {
    if (!match) return;
    if (!__ONLINE_ENABLED__ || !onlineRoom) {
      try {
        setMatch(applyCommand(match, "p1", command));
      } catch (error) {
        setToast(error instanceof Error ? error.message : "ดำเนินคำสั่งไม่สำเร็จ");
      }
      return;
    }
    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "command",
          code: onlineRoom.code,
          token: onlineRoom.token,
          command,
          version: onlineRoom.version,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.match) {
          setOnlineRoom({ ...onlineRoom, ...data } as OnlineRoom);
          setMatch(data.match);
        }
        throw new Error(data.message || "ดำเนินคำสั่งไม่สำเร็จ");
      }
      const next = { ...onlineRoom, ...data } as OnlineRoom;
      setOnlineRoom(next);
      if (next.match) setMatch(next.match);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "ดำเนินคำสั่งไม่สำเร็จ");
    }
  };

  return (
    <div className="app-shell">
      <TopBar screen={screen} onNavigate={navigate} />
      {screen === "home" ? (
        <HomeScreen deck={deck} onNavigate={navigate}
          installPrompt={installPrompt}
          onInstall={async () => {
            if (!installPrompt) return;
            await installPrompt.prompt();
            setInstallPrompt(null);
          }} />
      ) : null}
      {screen === "decks" ? (
        <DeckBuilder deck={deck} setDeck={setDeck}
          deckName={deckName} setDeckName={setDeckName}
          onPlay={() => navigate("play")} />
      ) : null}
      {screen === "play" ? (
        <PlayScreen deck={deck} deckName={deckName}
          onlineEnabled={__ONLINE_ENABLED__}
          onStartAi={startAi} busy={onlineBusy} error={onlineError}
          onCreateRoom={(name) =>
            roomRequest({ action: "create", playerName: name, deckIds: deck })
          }
          onJoinRoom={(code, name) =>
            roomRequest({ action: "join", code, playerName: name, deckIds: deck })
          } />
      ) : null}
      {__ONLINE_ENABLED__ && screen === "lobby" && onlineRoom ? (
        <LobbyScreen room={onlineRoom}
          onCopy={async () => {
            await navigator.clipboard?.writeText(onlineRoom.code);
            setToast("คัดลอกรหัสห้องแล้ว");
          }}
          onLeave={() => navigate("home")} />
      ) : null}
      {screen === "match" && match ? (
        <MatchScreen match={match}
          playerKey={onlineRoom?.playerKey || "p1"}
          online={Boolean(onlineRoom)}
          connection={onlineError ? "กำลังเชื่อมต่อใหม่" : "เชื่อมต่อแล้ว"}
          onCommand={handleCommand}
          onRematch={onlineRoom ? undefined : rematch}
          onChangeDeck={onlineRoom ? undefined : () => navigate("decks")}
          onExit={() => navigate("home")} />
      ) : null}
      <BottomNav screen={screen} onNavigate={navigate} />
      {toast ? <div className="toast" role="status">{toast}</div> : null}
    </div>
  );
}

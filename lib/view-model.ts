// Derived, presentation-only view model for a match. The UI must not recompute
// rules; it reads this Thai-labelled summary built purely from engine state
// (phase, pending power, active player). No move legality is decided here.
import type { GamePhase, MatchState, PlayerKey } from "./game-engine.ts";

export interface MatchViewModel {
  phase: GamePhase;
  phaseLabel: string;
  yourTurn: boolean;
  turnLabel: string;
  /** One-line Thai coaching for the current phase, from the viewer's side. */
  instruction: string;
  offensePower: number;
  /** Defense power committed so far (block stack); 0 when not blocking. */
  defenseProgress: number;
  offensePlayer: PlayerKey | null;
  finished: boolean;
  winnerIsViewer: boolean | null;
}

const PHASE_LABEL: Record<GamePhase, string> = {
  serve: "เสิร์ฟ",
  defense: "เลือกแนวรับ",
  draw: "จั่วการ์ด",
  receive: "รับบอล",
  toss: "เซตบอล",
  attack: "โจมตี",
  block: "บล็อก",
  finished: "จบการแข่งขัน",
};

function instructionFor(phase: GamePhase, yourTurn: boolean): string {
  if (phase === "finished") return "แมตช์จบแล้ว";
  if (!yourTurn) return "รอคู่แข่งเล่นในจังหวะนี้";
  switch (phase) {
    case "serve":
      return "ลงการ์ดตัวละครเป็นการเสิร์ฟเพื่อเปิดเกม";
    case "defense":
      return "เลือก ‘รับบอล’ เพื่อจั่วแล้วสวนกลับ หรือ ‘บล็อก’ เพื่อสกัดแรงบุก";
    case "draw":
      return "จั่วแล้ว กดไปจังหวะรับบอลเพื่อลงการ์ดรับ";
    case "receive":
      return "ลงการ์ดรับที่มีพลังรับไม่น้อยกว่าแต้มบุกของคู่แข่ง";
    case "toss":
      return "ลงการ์ดเซตเพื่อเตรียมบอลบุก";
    case "attack":
      return "ลงการ์ดโจมตี ยิ่งพลังสูงยิ่งกดดันแนวรับคู่แข่ง";
    case "block":
      return "ลงการ์ดบล็อกได้หลายใบให้พลังรวมถึงแต้มบุก แล้วกดยืนยัน";
    default:
      return "เลือกการ์ดที่เหมาะกับจังหวะนี้";
  }
}

export function describeMatch(state: MatchState, viewer: PlayerKey): MatchViewModel {
  const finished = state.status === "finished" || state.phase === "finished";
  const activePlayer = state.pendingChoice?.player ?? state.activePlayer;
  const yourTurn = !finished && activePlayer === viewer;
  return {
    phase: state.phase,
    phaseLabel: PHASE_LABEL[state.phase] ?? state.phase,
    yourTurn,
    turnLabel: finished ? "จบเกม" : yourTurn ? "ตาของคุณ" : "ตาคู่แข่ง",
    instruction: instructionFor(state.phase, yourTurn),
    offensePower: state.pending?.offensePower ?? 0,
    defenseProgress: state.phase === "block" ? state.pending?.blockPower ?? 0 : 0,
    offensePlayer: state.pending?.offensePlayer ?? null,
    finished,
    winnerIsViewer: finished ? state.winner === viewer : null,
  };
}

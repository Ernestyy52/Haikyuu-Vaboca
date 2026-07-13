import { PHASE_LABEL } from "../game-data";
import { MatchCard } from "./MatchCard";

export function CourtView({
  state, myTurn,
}: {
  state: Record<string, any>;
  myTurn: boolean;
}) {
  const court = state.court || {};
  const phases = ["serve", "receive", "set", "attack", "block"];
  const eventText =
    state.log?.[state.log.length - 1] ||
    "เตรียมอ่านเกม แล้วเลือกการ์ดที่เหมาะกับจังหวะ";
  return (
    <section className="arena-court">
      <div className="court-net"><i /><span>NET</span><i /></div>
      <div className="phase-banner" key={state.phase + "-" + state.turn}>
        <small>{myTurn ? "ตาของคุณ" : "ตาคู่แข่ง"}</small>
        <b>{PHASE_LABEL[state.phase] || state.phase}</b>
      </div>
      <div className="ball-orbit" key={(state.turn || 0) + "-" + state.phase}>
        <span>●</span>
      </div>
      <div className="court-slots">
        {phases.map((phase) => {
          const played = court[phase];
          const instance = played?.card || played?.instance || played;
          const slotNumber =
            phase === "serve" ? "01" :
            phase === "receive" ? "02" :
            phase === "set" ? "03" :
            phase === "attack" ? "04" : "05";
          return (
            <div
              className={"court-slot court-slot--" + phase +
                (played ? " has-card" : "")}
              key={phase}
            >
              <small>{PHASE_LABEL[phase]}</small>
              {played ? (
                <MatchCard instance={instance} compact />
              ) : (
                <span className="slot-index">{slotNumber}</span>
              )}
              {played?.power != null ? (
                <b className="slot-power">{played.power}</b>
              ) : null}
            </div>
          );
        })}
      </div>
      <p className="match-event">{eventText}</p>
    </section>
  );
}

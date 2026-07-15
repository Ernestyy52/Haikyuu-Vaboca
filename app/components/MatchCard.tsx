import { cardForInstance, publicAssetPath } from "../game-data";
import { AppMark } from "./Shell";

export function MatchCard({
  instance,
  compact = false,
}: {
  instance: { cardId?: string; id?: string } | null | undefined;
  compact?: boolean;
}) {
  const card = cardForInstance(instance);
  if (!card) {
    return (
      <div className="card-back">
        <AppMark compact />
      </div>
    );
  }
  return (
    <div
      className={"match-card" + (compact ? " match-card--compact" : "")}
    >
      <img src={publicAssetPath(card.file)} alt={card.name} />
      <span>{card.name}</span>
    </div>
  );
}

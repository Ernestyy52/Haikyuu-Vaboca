import { cardForInstance } from "../game-data";
import { AppMark } from "./Shell";
import { assetUrl } from "../asset-url";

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
      <img src={assetUrl(card.file)} alt={card.name}
        onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />
      <span>{card.name}</span>
    </div>
  );
}

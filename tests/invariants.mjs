// Shared engine invariants used by the simulation gate and rules tests.
// Every check throws an Error with a descriptive message on violation so a
// failing seed/step is reproducible.

const PHASES = new Set([
  "serve",
  "block",
  "receive",
  "toss",
  "attack",
  "draw",
  "defense",
  "finished",
]);

const DECK_SIZE = 40;

// All uids currently on the court, de-duplicated (court.set aliases toss and
// court.block aliases the last blocker, so they share a uid).
function courtPlays(state) {
  const plays = [
    state.court.serve,
    state.court.receive,
    state.court.toss,
    state.court.attack,
    ...state.court.blockers,
  ].filter(Boolean);
  const seen = new Set();
  const unique = [];
  for (const play of plays) {
    if (seen.has(play.card.uid)) continue;
    seen.add(play.card.uid);
    unique.push(play);
  }
  return unique;
}

// Returns a map uid -> array of location labels where the uid was found.
function locateAllCards(state) {
  const locations = new Map();
  const record = (uid, label) => {
    const list = locations.get(uid) ?? [];
    list.push(label);
    locations.set(uid, list);
  };
  for (const key of ["p1", "p2"]) {
    const player = state.players[key];
    for (const zone of ["deck", "hand", "discard", "eventArea", "setCards"]) {
      for (const card of player[zone]) record(card.uid, `${key}.${zone}`);
    }
  }
  for (const play of courtPlays(state)) {
    record(play.card.uid, `court.${play.action}`);
    // Guts stacked beneath a court Character (§8-3) are still in play and must be
    // conserved just like any other card.
    for (const guts of play.guts ?? []) {
      record(guts.uid, `court.${play.action}.guts`);
    }
  }
  return locations;
}

export function assertInvariants(state, context = "") {
  const where = context ? ` [${context}]` : "";

  // Valid phase + status coupling.
  if (!PHASES.has(state.phase)) {
    throw new Error(`invalid phase "${state.phase}"${where}`);
  }
  if (state.status === "finished" && state.phase !== "finished") {
    throw new Error(`finished status but phase="${state.phase}"${where}`);
  }
  if (state.status === "playing" && state.phase === "finished") {
    throw new Error(`playing status but phase="finished"${where}`);
  }

  // Valid active player, coupled to any pending choice.
  if (state.activePlayer !== "p1" && state.activePlayer !== "p2") {
    throw new Error(`invalid activePlayer "${state.activePlayer}"${where}`);
  }
  if (state.pendingChoice && state.pendingChoice.player !== state.activePlayer) {
    throw new Error(
      `pendingChoice.player=${state.pendingChoice.player} but activePlayer=${state.activePlayer}${where}`,
    );
  }

  // No duplicate uid across every zone + court.
  const locations = locateAllCards(state);
  for (const [uid, places] of locations) {
    if (places.length > 1) {
      throw new Error(`duplicate uid ${uid} in ${places.join(", ")}${where}`);
    }
  }

  // Card conservation: exactly 40 uids per owner, 80 total.
  const perOwner = { p1: 0, p2: 0 };
  for (const uid of locations.keys()) {
    const owner = uid.startsWith("p1-") ? "p1" : uid.startsWith("p2-") ? "p2" : null;
    if (!owner) throw new Error(`uid ${uid} has no resolvable owner${where}`);
    perOwner[owner] += 1;
  }
  if (perOwner.p1 !== DECK_SIZE || perOwner.p2 !== DECK_SIZE) {
    throw new Error(
      `card conservation broken: p1=${perOwner.p1} p2=${perOwner.p2} (expected ${DECK_SIZE} each)${where}`,
    );
  }

  // Finished state must name a valid winner backed by three losses.
  if (state.status === "finished") {
    if (state.winner !== "p1" && state.winner !== "p2") {
      throw new Error(`finished without a valid winner (${state.winner})${where}`);
    }
    const loser = state.winner === "p1" ? "p2" : "p1";
    if (state.players[loser].lostSets < state.rules.lossesToLoseMatch) {
      throw new Error(
        `finished but loser ${loser} has only ${state.players[loser].lostSets} losses${where}`,
      );
    }
  }
}

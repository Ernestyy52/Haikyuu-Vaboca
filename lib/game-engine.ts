import rawCards from "../app/data/cards.json";

export type PlayerKey = "p1" | "p2";
export type GamePhase = "serve" | "receive" | "set" | "attack" | "block" | "finished";
export type PlayablePhase = Exclude<GamePhase, "finished">;
export type AiDifficulty = "rookie" | "pro" | "champion";

export interface CardStats {
  position?: string;
  roleThai?: string;
  serve: number;
  receive: number;
  set: number;
  attack: number;
  block: number;
  canServe: boolean;
}

export interface CardDefinition {
  id: string;
  name: string;
  nameJp?: string;
  legacyName?: string;
  file?: string;
  type: "player" | "tactic";
  stats?: CardStats;
  copies?: number;
  effectThai?: string;
}

export interface CardInstance {
  uid: string;
  cardId: string;
  owner: PlayerKey;
}

export type CardReference = Pick<CardInstance, 'uid' | 'cardId'> & {
  owner?: PlayerKey;
};

export interface PlayerState {
  key: PlayerKey;
  name: string;
  deck: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
  score: number;
  setsWon: number;
  /** Populated only by sanitizeMatchForPlayer. */
  hiddenHandCount: number;
  /** Populated only by sanitizeMatchForPlayer. */
  hiddenDeckCount: number;
}

export interface CourtPlay {
  player: PlayerKey;
  card: CardInstance;
  power: number;
}

export interface CourtState {
  serve: CourtPlay | null;
  receive: CourtPlay | null;
  set: CourtPlay | null;
  attack: CourtPlay | null;
  block: CourtPlay | null;
}

export interface PendingPower {
  servePower: number;
  setPower: number;
  attackPower: number;
}

export interface PlayerBonuses {
  serve: number;
  receive: number;
  set: number;
  attack: number;
  block: number;
}

export interface MatchRules {
  deckSize: 24;
  startingHandSize: 6;
  pointsToWinSet: 7;
  winBy: 2;
  setsToWinMatch: 2;
}

export interface SetResult {
  setNumber: number;
  winner: PlayerKey;
  p1Score: number;
  p2Score: number;
}

export type GameEventType =
  | "match-start"
  | "card-played"
  | "tactic"
  | "draw"
  | "discard"
  | "recycle"
  | "point"
  | "set"
  | "match-end";

export interface GameEvent {
  turn: number;
  type: GameEventType;
  message: string;
  actor?: PlayerKey;
  cardId?: string;
  value?: number;
  winner?: PlayerKey;
}

export interface MatchState {
  [key: string]: unknown;
  id: string;
  status: "playing" | "finished";
  phase: GamePhase;
  activePlayer: PlayerKey;
  server: PlayerKey;
  setNumber: number;
  rally: number;
  turn: number;
  players: Record<PlayerKey, PlayerState>;
  court: CourtState;
  pending: PendingPower;
  bonuses: Record<PlayerKey, PlayerBonuses>;
  setHistory: SetResult[];
  lastPointWinner: PlayerKey | null;
  winner: PlayerKey | null;
  /** Deterministic PRNG state. Sanitized snapshots replace it with zero. */
  rngState: number;
  rules: MatchRules;
  log: string[];
  events: GameEvent[];
}

export interface CreateMatchOptions {
  p1Name?: string;
  p2Name?: string;
  seed?: number;
}

export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GameRuleError";
  }
}

export const MATCH_RULES: MatchRules = Object.freeze({
  deckSize: 24,
  startingHandSize: 6,
  pointsToWinSet: 7,
  winBy: 2,
  setsToWinMatch: 2,
});

const catalog: Record<string, CardDefinition> = {};
for (const card of rawCards as CardDefinition[]) {
  catalog[card.id] = card;
}

export const CARD_DEFINITIONS: Readonly<Record<string, CardDefinition>> = Object.freeze(catalog);

const PHASES: readonly PlayablePhase[] = ["serve", "receive", "set", "attack", "block"];

const emptyCourt = (): CourtState => ({
  serve: null,
  receive: null,
  set: null,
  attack: null,
  block: null,
});

const emptyPending = (): PendingPower => ({
  servePower: 0,
  setPower: 0,
  attackPower: 0,
});

const emptyBonuses = (): PlayerBonuses => ({
  serve: 0,
  receive: 0,
  set: 0,
  attack: 0,
  block: 0,
});

type TacticRule =
  | {
      kind: "bonus";
      amount: number;
      target: "receive" | "attack" | "block" | "current";
      allowed: readonly PlayablePhase[];
    }
  | {
      kind: "draw";
      amount: number;
      discard: number;
      allowed: readonly PlayablePhase[];
    }
  | {
      kind: "random-discard";
      allowed: readonly PlayablePhase[];
    };

const ANY_PHASE = PHASES;

const TACTIC_RULES: Readonly<Record<string, TacticRule>> = Object.freeze({
  kara_12: { kind: "bonus", amount: 3, target: "attack", allowed: ["attack"] },
  kara_13: { kind: "draw", amount: 1, discard: 0, allowed: ANY_PHASE },
  kara_14: { kind: "draw", amount: 2, discard: 1, allowed: ANY_PHASE },
  kara_15: { kind: "bonus", amount: 2, target: "receive", allowed: ["receive"] },
  kara_16: { kind: "bonus", amount: 4, target: "receive", allowed: ["receive"] },
  kara_17: { kind: "bonus", amount: 3, target: "current", allowed: ["attack", "block"] },
  kara_18: { kind: "bonus", amount: 4, target: "block", allowed: ["block"] },
  kara_19: { kind: "draw", amount: 1, discard: 0, allowed: ANY_PHASE },
  riva_12: { kind: "bonus", amount: 4, target: "block", allowed: ["block"] },
  riva_13: { kind: "random-discard", allowed: ANY_PHASE },
  riva_14: { kind: "draw", amount: 1, discard: 0, allowed: ANY_PHASE },
  riva_15: { kind: "draw", amount: 2, discard: 1, allowed: ANY_PHASE },
  riva_16: { kind: "bonus", amount: 3, target: "attack", allowed: ["attack"] },
  riva_17: { kind: "bonus", amount: 2, target: "receive", allowed: ["receive"] },
  riva_18: { kind: "bonus", amount: 4, target: "receive", allowed: ["receive"] },
  riva_19: { kind: "bonus", amount: 3, target: "current", allowed: ["attack", "block"] },
});

const POWER_BONUS_BY_CARD: Readonly<
  Record<string, Partial<Record<PlayablePhase, number>>>
> = Object.freeze({
  kara_03: { receive: 1 },
  kara_05: { receive: 2 },
  kara_07: { block: 1 },
  kara_08: { serve: 1 },
  riva_00: { block: 1 },
  riva_02: { receive: 2 },
  riva_03: { attack: 2 },
  riva_07: { receive: 1 },
  riva_08: { block: 1 },
});

const CONDITIONAL_ATTACK_BONUS: Readonly<Record<string, number>> = Object.freeze({
  kara_04: 1,
  kara_06: 2,
  riva_04: 1,
  riva_11: 1,
});

const DRAW_ON_ANY_PLAY = new Set(["kara_10", "riva_09"]);
const RETURN_DISCARD_ON_PLAY = new Set(["kara_11", "riva_10"]);

export function getCardDefinition(cardId: string): CardDefinition | undefined {
  return CARD_DEFINITIONS[cardId];
}

export function createMatch(
  p1DeckIds: string[],
  p2DeckIds: string[],
  options: CreateMatchOptions = {},
): MatchState {
  validateDeck("p1", p1DeckIds);
  validateDeck("p2", p2DeckIds);

  const seed = normalizeSeed(
    options.seed ?? hashString(`${p1DeckIds.join("|")}::${p2DeckIds.join("|")}`),
  );
  let rngState = seed;

  const p1Cards = instantiateDeck("p1", p1DeckIds);
  const p2Cards = instantiateDeck("p2", p2DeckIds);
  const shuffledP1 = shuffleWithState(p1Cards, rngState);
  rngState = shuffledP1.rngState;
  const shuffledP2 = shuffleWithState(p2Cards, rngState);
  rngState = shuffledP2.rngState;
  const serverRoll = nextRandom(rngState);
  rngState = serverRoll.rngState;
  const server: PlayerKey = serverRoll.value < 0.5 ? "p1" : "p2";

  const state: MatchState = {
    id: `match-${seed.toString(36)}-${hashString(p1DeckIds.concat(p2DeckIds).join("|"))
      .toString(36)}`,
    status: "playing",
    phase: "serve",
    activePlayer: server,
    server,
    setNumber: 1,
    rally: 1,
    turn: 0,
    players: {
      p1: createPlayer("p1", options.p1Name ?? "Player 1", shuffledP1.items),
      p2: createPlayer("p2", options.p2Name ?? "Player 2", shuffledP2.items),
    },
    court: emptyCourt(),
    pending: emptyPending(),
    bonuses: { p1: emptyBonuses(), p2: emptyBonuses() },
    setHistory: [],
    lastPointWinner: null,
    winner: null,
    rngState,
    rules: MATCH_RULES,
    log: [],
    events: [],
  };

  drawToStartingHand(state, "p1");
  drawToStartingHand(state, "p2");
  pushEvent(state, {
    type: "match-start",
    message: `${state.players[server].name} เริ่มเสิร์ฟ`,
    actor: server,
  });
  return state;
}

export function legalCard(
  state: MatchState,
  actor: PlayerKey,
  cardInstance: CardReference,
): boolean {
  if (state.status !== "playing" || state.phase === "finished") return false;
  if (state.activePlayer !== actor) return false;
  if (cardInstance.owner !== undefined && cardInstance.owner !== actor) return false;
  if (!state.players[actor].hand.some((card) => card.uid === cardInstance.uid)) return false;

  const definition = CARD_DEFINITIONS[cardInstance.cardId];
  if (!definition) return false;

  if (definition.type === "tactic") {
    const rule = TACTIC_RULES[definition.id];
    return Boolean(rule?.allowed.includes(state.phase));
  }

  if (!definition.stats) return false;
  if (state.phase === "serve") return definition.stats.canServe;
  return true;
}

export function playCard(state: MatchState, actor: PlayerKey, uid: string): MatchState {
  const card = state.players[actor]?.hand.find((candidate) => candidate.uid === uid);
  if (!card) throw new GameRuleError("ไม่พบการ์ดใบนี้ในมือผู้เล่น");
  if (!legalCard(state, actor, card)) {
    throw new GameRuleError("ไม่สามารถเล่นการ์ดใบนี้ในจังหวะปัจจุบันได้");
  }

  const draft = cloneMatch(state);
  const draftPlayer = draft.players[actor];
  const handIndex = draftPlayer.hand.findIndex((candidate) => candidate.uid === uid);
  const [playedCard] = draftPlayer.hand.splice(handIndex, 1);
  const definition = CARD_DEFINITIONS[playedCard.cardId];
  draft.turn += 1;

  if (definition.type === "tactic") {
    applyTactic(draft, actor, playedCard, definition);
    return draft;
  }

  const phase = draft.phase;
  if (phase === "finished") throw new GameRuleError("การแข่งขันจบแล้ว");
  const power = calculatePower(draft, actor, definition, phase);
  draft.court[phase] = { player: actor, card: playedCard, power };
  draft.bonuses[actor][phase] = 0;
  pushEvent(draft, {
    type: "card-played",
    message: `${draft.players[actor].name} เล่น ${definition.name} ในจังหวะ ${phase}`,
    actor,
    cardId: definition.id,
    value: power,
  });

  drawCards(draft, actor, 1);
  applyImmediatePlayerAbility(draft, actor, definition, phase);

  switch (phase) {
    case "serve":
      draft.pending.servePower = power;
      draft.phase = "receive";
      draft.activePlayer = otherPlayer(actor);
      break;
    case "receive":
      if (power < draft.pending.servePower) {
        scorePoint(draft, draft.server, `รับบอลไม่สำเร็จ (${power} < ${draft.pending.servePower})`);
      } else {
        draft.phase = "set";
        draft.activePlayer = actor;
      }
      break;
    case "set":
      draft.pending.setPower = power;
      draft.phase = "attack";
      draft.activePlayer = actor;
      break;
    case "attack":
      draft.pending.attackPower = power;
      draft.phase = "block";
      draft.activePlayer = otherPlayer(actor);
      break;
    case "block": {
      const attacker = draft.court.attack?.player ?? otherPlayer(actor);
      const winner = power >= draft.pending.attackPower ? actor : attacker;
      const reason =
        winner === actor
          ? `บล็อกสำเร็จ (${power} ≥ ${draft.pending.attackPower})`
          : `การโจมตีผ่านบล็อก (${draft.pending.attackPower} > ${power})`;
      scorePoint(draft, winner, reason);
      break;
    }
  }

  return draft;
}

export function chooseAiAction(
  state: MatchState,
  actor: PlayerKey,
  difficulty: AiDifficulty,
): string | null {
  if (state.status !== "playing" || state.activePlayer !== actor || state.phase === "finished") {
    return null;
  }

  const legal = state.players[actor].hand.filter((card) => legalCard(state, actor, card));
  if (legal.length === 0) return null;

  const ordered = [...legal].sort((a, b) => a.uid.localeCompare(b.uid));
  if (difficulty === "rookie") {
    const index = stableChoiceIndex(state, actor, ordered.length);
    return ordered[index]?.uid ?? null;
  }

  const playerCards = ordered.filter(
    (card) => CARD_DEFINITIONS[card.cardId]?.type === "player",
  );
  const tacticCards = ordered.filter(
    (card) => CARD_DEFINITIONS[card.cardId]?.type === "tactic",
  );
  const tactic = bestTacticForAi(state, actor, tacticCards, playerCards.length, difficulty);
  if (tactic) return tactic.uid;
  if (playerCards.length === 0) return ordered[0]?.uid ?? null;

  const scored = playerCards.map((card) => ({
    card,
    power: previewPower(state, actor, CARD_DEFINITIONS[card.cardId]),
  }));

  if (difficulty === "champion" && (state.phase === "receive" || state.phase === "block")) {
    const threshold =
      state.phase === "receive" ? state.pending.servePower : state.pending.attackPower;
    const sufficient = scored
      .filter((entry) => entry.power >= threshold)
      .sort((a, b) => a.power - b.power || a.card.uid.localeCompare(b.card.uid));
    if (sufficient.length > 0) return sufficient[0].card.uid;
  }

  scored.sort((a, b) => b.power - a.power || a.card.uid.localeCompare(b.card.uid));
  return scored[0]?.card.uid ?? null;
}

/**
 * Produces a wire-safe MatchState-shaped snapshot. The viewer sees their hand,
 * the opponent hand is empty with hiddenHandCount set, and both deck orders are hidden.
 */
export function sanitizeMatchForPlayer(state: MatchState, actor: PlayerKey): MatchState {
  if (actor !== "p1" && actor !== "p2") throw new GameRuleError("ผู้เล่นไม่ถูกต้อง");
  const sanitized = cloneMatch(state);

  for (const key of ["p1", "p2"] as const) {
    const source = state.players[key];
    const target = sanitized.players[key];
    target.deck = [];
    target.hiddenDeckCount = source.deck.length;
    if (key === actor) {
      target.hiddenHandCount = 0;
    } else {
      target.hand = [];
      target.hiddenHandCount = source.hand.length;
    }
  }

  sanitized.rngState = 0;
  return sanitized;
}

function validateDeck(player: PlayerKey, ids: readonly string[]): void {
  if (ids.length !== MATCH_RULES.deckSize) {
    throw new GameRuleError(`เด็ค ${player} ต้องมี ${MATCH_RULES.deckSize} ใบ`);
  }
  for (const id of ids) {
    if (!CARD_DEFINITIONS[id]) throw new GameRuleError(`ไม่พบข้อมูลการ์ด ${id}`);
  }
}

function instantiateDeck(owner: PlayerKey, ids: readonly string[]): CardInstance[] {
  return ids.map((cardId, index) => ({
    uid: `${owner}-${index + 1}-${cardId}`,
    cardId,
    owner,
  }));
}

function createPlayer(key: PlayerKey, name: string, deck: CardInstance[]): PlayerState {
  return {
    key,
    name: name.trim() || (key === "p1" ? "Player 1" : "Player 2"),
    deck,
    hand: [],
    discard: [],
    score: 0,
    setsWon: 0,
    hiddenHandCount: 0,
    hiddenDeckCount: 0,
  };
}

function otherPlayer(player: PlayerKey): PlayerKey {
  return player === "p1" ? "p2" : "p1";
}

function statForPhase(definition: CardDefinition, phase: PlayablePhase): number {
  if (!definition.stats) return 0;
  return definition.stats[phase];
}

function isBehind(state: MatchState, actor: PlayerKey): boolean {
  return state.players[actor].score < state.players[otherPlayer(actor)].score;
}

function cardAbilityPowerBonus(
  state: MatchState,
  actor: PlayerKey,
  cardId: string,
  phase: PlayablePhase,
): number {
  let bonus = POWER_BONUS_BY_CARD[cardId]?.[phase] ?? 0;
  if (phase === "attack" && isBehind(state, actor)) {
    bonus += CONDITIONAL_ATTACK_BONUS[cardId] ?? 0;
  }
  return bonus;
}

function calculatePower(
  state: MatchState,
  actor: PlayerKey,
  definition: CardDefinition,
  phase: PlayablePhase,
): number {
  const setContribution = phase === "attack" ? state.pending.setPower : 0;
  return Math.max(
    0,
    statForPhase(definition, phase) +
      setContribution +
      state.bonuses[actor][phase] +
      cardAbilityPowerBonus(state, actor, definition.id, phase),
  );
}

function previewPower(
  state: MatchState,
  actor: PlayerKey,
  definition: CardDefinition,
): number {
  if (state.phase === "finished" || definition.type !== "player") return 0;
  return calculatePower(state, actor, definition, state.phase);
}

function applyImmediatePlayerAbility(
  state: MatchState,
  actor: PlayerKey,
  definition: CardDefinition,
  phase: PlayablePhase,
): void {
  const cardId = definition.id;
  let shouldDraw = DRAW_ON_ANY_PLAY.has(cardId);
  shouldDraw ||= cardId === "kara_02" && phase === "set";
  shouldDraw ||= cardId === "kara_09" && phase === "receive";
  shouldDraw ||= cardId === "riva_01" && phase === "set";
  shouldDraw ||= cardId === "riva_06" && isBehind(state, actor);

  if (shouldDraw) {
    const drawn = drawCards(state, actor, 1);
    if (drawn > 0) {
      pushEvent(state, {
        type: "draw",
        message: `${state.players[actor].name} จั่วการ์ดจากเอฟเฟกต์ 1 ใบ`,
        actor,
        cardId,
        value: drawn,
      });
    }
  }

  if (RETURN_DISCARD_ON_PLAY.has(cardId)) {
    const returned = state.players[actor].discard.pop();
    if (returned) {
      state.players[actor].hand.push(returned);
      pushEvent(state, {
        type: "draw",
        message: `${state.players[actor].name} นำการ์ดจากกองทิ้งกลับขึ้นมือ`,
        actor,
        cardId: returned.cardId,
      });
    }
  }
}

function applyTactic(
  state: MatchState,
  actor: PlayerKey,
  card: CardInstance,
  definition: CardDefinition,
): void {
  const rule = TACTIC_RULES[definition.id];
  if (!rule || state.phase === "finished") {
    throw new GameRuleError("ไม่พบเอฟเฟกต์ของการ์ดกลยุทธ์");
  }

  if (rule.kind === "bonus") {
    const target = rule.target === "current" ? state.phase : rule.target;
    state.bonuses[actor][target] += rule.amount;
  } else if (rule.kind === "draw") {
    const drawn = drawCards(state, actor, rule.amount);
    for (let index = 0; index < rule.discard; index += 1) {
      discardWeakestCard(state, actor);
    }
    if (drawn > 0) {
      pushEvent(state, {
        type: "draw",
        message: `${state.players[actor].name} จั่วการ์ด ${drawn} ใบ`,
        actor,
        value: drawn,
      });
    }
  } else {
    randomDiscardFromOpponent(state, actor);
  }

  state.players[actor].discard.push(card);
  pushEvent(state, {
    type: "tactic",
    message: `${state.players[actor].name} ใช้กลยุทธ์ ${definition.name}`,
    actor,
    cardId: definition.id,
  });
}

function discardWeakestCard(state: MatchState, actor: PlayerKey): void {
  const hand = state.players[actor].hand;
  if (hand.length === 0) return;
  let weakestIndex = 0;
  let weakestValue = cardValue(hand[0]);
  for (let index = 1; index < hand.length; index += 1) {
    const value = cardValue(hand[index]);
    if (value < weakestValue) {
      weakestIndex = index;
      weakestValue = value;
    }
  }
  const [discarded] = hand.splice(weakestIndex, 1);
  state.players[actor].discard.push(discarded);
  pushEvent(state, {
    type: "discard",
    message: `${state.players[actor].name} ทิ้งการ์ด 1 ใบ`,
    actor,
    cardId: discarded.cardId,
  });
}

function randomDiscardFromOpponent(state: MatchState, actor: PlayerKey): void {
  const opponent = otherPlayer(actor);
  const hand = state.players[opponent].hand;
  if (hand.length === 0) return;
  const index = randomIndex(state, hand.length);
  const [discarded] = hand.splice(index, 1);
  state.players[opponent].discard.push(discarded);
  pushEvent(state, {
    type: "discard",
    message: `${state.players[opponent].name} ถูกสุ่มทิ้งการ์ด 1 ใบ`,
    actor,
    cardId: discarded.cardId,
  });
}

function cardValue(card: CardInstance): number {
  const definition = CARD_DEFINITIONS[card.cardId];
  if (!definition?.stats) return 0;
  const { serve, receive, set, attack, block } = definition.stats;
  return serve + receive + set + attack + block;
}

function scorePoint(state: MatchState, winner: PlayerKey, reason: string): void {
  const attack = state.court.attack;
  if (attack?.player === winner && attack.card.cardId === "kara_00") {
    const drawn = drawCards(state, winner, 1);
    if (drawn > 0) {
      pushEvent(state, {
        type: "draw",
        message: `${state.players[winner].name} จั่ว 1 ใบจากการโจมตีที่ชนะ`,
        actor: winner,
        cardId: attack.card.cardId,
      });
    }
  }

  moveCourtToDiscard(state);
  state.players[winner].score += 1;
  state.lastPointWinner = winner;
  pushEvent(state, {
    type: "point",
    message: `${state.players[winner].name} ได้แต้ม: ${reason}`,
    winner,
    actor: winner,
    value: state.players[winner].score,
  });

  const loser = otherPlayer(winner);
  if (isSetWinner(state.players[winner].score, state.players[loser].score)) {
    state.setHistory.push({
      setNumber: state.setNumber,
      winner,
      p1Score: state.players.p1.score,
      p2Score: state.players.p2.score,
    });
    state.players[winner].setsWon += 1;
    pushEvent(state, {
      type: "set",
      message: `${state.players[winner].name} ชนะเซต ${state.setNumber}`,
      winner,
      actor: winner,
      value: state.players[winner].setsWon,
    });

    if (state.players[winner].setsWon >= state.rules.setsToWinMatch) {
      resetRallyValues(state);
      state.status = "finished";
      state.phase = "finished";
      state.activePlayer = winner;
      state.winner = winner;
      pushEvent(state, {
        type: "match-end",
        message: `${state.players[winner].name} ชนะการแข่งขัน`,
        winner,
        actor: winner,
      });
      return;
    }

    state.players.p1.score = 0;
    state.players.p2.score = 0;
    state.setNumber += 1;
  }

  state.server = winner;
  state.activePlayer = winner;
  state.phase = "serve";
  state.rally += 1;
  resetRallyValues(state);
  drawToStartingHand(state, "p1");
  drawToStartingHand(state, "p2");
}

function isSetWinner(score: number, opponentScore: number): boolean {
  return (
    score >= MATCH_RULES.pointsToWinSet && score - opponentScore >= MATCH_RULES.winBy
  );
}

function moveCourtToDiscard(state: MatchState): void {
  for (const phase of PHASES) {
    const play = state.court[phase];
    if (play) state.players[play.player].discard.push(play.card);
  }
}

function resetRallyValues(state: MatchState): void {
  state.court = emptyCourt();
  state.pending = emptyPending();
  state.bonuses = { p1: emptyBonuses(), p2: emptyBonuses() };
}

function drawToStartingHand(state: MatchState, actor: PlayerKey): void {
  const missing = Math.max(0, state.rules.startingHandSize - state.players[actor].hand.length);
  drawCards(state, actor, missing);
}

function drawCards(state: MatchState, actor: PlayerKey, amount: number): number {
  let drawn = 0;
  for (let count = 0; count < amount; count += 1) {
    const player = state.players[actor];
    if (player.deck.length === 0) recycleDiscard(state, actor);
    const card = player.deck.pop();
    if (!card) break;
    player.hand.push(card);
    drawn += 1;
  }
  return drawn;
}

function recycleDiscard(state: MatchState, actor: PlayerKey): void {
  const player = state.players[actor];
  if (player.discard.length === 0) return;
  const shuffled = shuffleWithState(player.discard, state.rngState);
  player.deck = shuffled.items;
  player.discard = [];
  state.rngState = shuffled.rngState;
  pushEvent(state, {
    type: "recycle",
    message: `${player.name} สับกองทิ้งกลับเป็นเด็ค`,
    actor,
  });
}

function bestTacticForAi(
  state: MatchState,
  actor: PlayerKey,
  tactics: CardInstance[],
  playablePlayerCount: number,
  difficulty: Exclude<AiDifficulty, "rookie">,
): CardInstance | null {
  const scored = tactics
    .map((card) => ({ card, score: tacticAiScore(state, actor, card, playablePlayerCount, difficulty) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.card.uid.localeCompare(b.card.uid));
  return scored[0]?.card ?? null;
}

function tacticAiScore(
  state: MatchState,
  actor: PlayerKey,
  card: CardInstance,
  playablePlayerCount: number,
  difficulty: Exclude<AiDifficulty, "rookie">,
): number {
  const rule = TACTIC_RULES[card.cardId];
  if (!rule || state.phase === "finished") return -1;
  if (rule.kind === "bonus") {
    const target = rule.target === "current" ? state.phase : rule.target;
    if (state.bonuses[actor][target] > 0) return -1;
    if (target === "receive" || target === "block") {
      const threshold = target === "receive" ? state.pending.servePower : state.pending.attackPower;
      const currentBest = Math.max(
        0,
        ...state.players[actor].hand
          .filter((candidate) => CARD_DEFINITIONS[candidate.cardId]?.type === "player")
          .map((candidate) => previewPower(state, actor, CARD_DEFINITIONS[candidate.cardId])),
      );
      if (currentBest >= threshold) return -1;
    }
    return 100 + rule.amount;
  }
  if (rule.kind === "random-discard") {
    return state.players[otherPlayer(actor)].hand.length > 0
      ? difficulty === "champion"
        ? 30
        : 18
      : -1;
  }
  if (playablePlayerCount === 0) return 90 + rule.amount;
  if (state.players[actor].hand.length <= 4) return 35 + rule.amount;
  return difficulty === "champion" && rule.amount > rule.discard ? 8 : -1;
}

function stableChoiceIndex(state: MatchState, actor: PlayerKey, length: number): number {
  if (length <= 1) return 0;
  const salt = actor === "p1" ? 0x13579bdf : 0x2468ace0;
  const mixed = normalizeSeed(state.rngState ^ state.turn ^ salt);
  return mixed % length;
}

function randomIndex(state: MatchState, length: number): number {
  const random = nextRandom(state.rngState);
  state.rngState = random.rngState;
  return Math.min(length - 1, Math.floor(random.value * length));
}

function cloneMatch(state: MatchState): MatchState {
  return {
    ...state,
    players: {
      p1: clonePlayer(state.players.p1),
      p2: clonePlayer(state.players.p2),
    },
    court: {
      serve: cloneCourtPlay(state.court.serve),
      receive: cloneCourtPlay(state.court.receive),
      set: cloneCourtPlay(state.court.set),
      attack: cloneCourtPlay(state.court.attack),
      block: cloneCourtPlay(state.court.block),
    },
    pending: { ...state.pending },
    bonuses: {
      p1: { ...state.bonuses.p1 },
      p2: { ...state.bonuses.p2 },
    },
    setHistory: state.setHistory.map((result) => ({ ...result })),
    rules: { ...state.rules },
    log: [...state.log],
    events: state.events.map((event) => ({ ...event })),
  };
}

function clonePlayer(player: PlayerState): PlayerState {
  return {
    ...player,
    deck: player.deck.map(cloneCard),
    hand: player.hand.map(cloneCard),
    discard: player.discard.map(cloneCard),
  };
}

function cloneCard(card: CardInstance): CardInstance {
  return { ...card };
}

function cloneCourtPlay(play: CourtPlay | null): CourtPlay | null {
  if (!play) return null;
  return { ...play, card: cloneCard(play.card) };
}

function pushEvent(state: MatchState, event: Omit<GameEvent, "turn">): void {
  state.events.push({ ...event, turn: state.turn });
  state.log.push(event.message);
  if (state.events.length > 120) state.events.splice(0, state.events.length - 120);
  if (state.log.length > 120) state.log.splice(0, state.log.length - 120);
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function normalizeSeed(seed: number): number {
  const normalized = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return normalized || 0x6d2b79f5;
}

function nextRandom(rngState: number): { value: number; rngState: number } {
  let next = normalizeSeed(rngState);
  next ^= next << 13;
  next ^= next >>> 17;
  next ^= next << 5;
  const unsigned = next >>> 0;
  return { value: unsigned / 0x1_0000_0000, rngState: unsigned };
}

function shuffleWithState<T>(
  source: readonly T[],
  initialRngState: number,
): { items: T[]; rngState: number } {
  const items = [...source];
  let rngState = initialRngState;
  for (let index = items.length - 1; index > 0; index -= 1) {
    const random = nextRandom(rngState);
    rngState = random.rngState;
    const target = Math.floor(random.value * (index + 1));
    [items[index], items[target]] = [items[target], items[index]];
  }
  return { items, rngState };
}

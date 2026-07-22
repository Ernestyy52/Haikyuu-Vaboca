import rawCards from "../app/data/cards.json" with { type: "json" };

export type PlayerKey = "p1" | "p2";
export type CardKind = "character" | "event";
export type LegacyCardType = "player" | "character" | "tactic" | "event";
export type CharacterAction = "serve" | "block" | "receive" | "toss" | "attack";
export type DefenseRoute = "receive" | "block";
/** Source of the incoming ball a defender must answer (§5-6-2, §5-17). */
export type BallOrigin = "serve" | "attack" | "block";
export type GamePhase = CharacterAction | "draw" | "defense" | "finished";
export type PlayablePhase = CharacterAction;
export type CardPlayMode = "action" | "event";
export type AiDifficulty = "rookie" | "pro" | "champion";

export const RULESET_VERSION = "break-official-2026-07-15.2";

export interface CardStats {
  position?: string;
  roleThai?: string;
  serve?: number | null;
  block?: number | null;
  receive?: number | null;
  toss?: number | null;
  /** Compatibility alias used by the first prototype catalog. */
  set?: number | null;
  attack?: number | null;
  /** Legacy catalogs encoded a dash as serve: 0 plus canServe: false. */
  canServe?: boolean;
}

/** JSON-safe effect vocabulary. Unknown operations resolve as a logged no-op. */
export interface EffectSpec {
  op?: string;
  kind?: string;
  trigger?: string | string[];
  amount?: number;
  count?: number;
  stat?: CharacterAction | "current" | string;
  target?: "self" | "opponent" | PlayerKey | string;
  mode?: "choose" | "random" | "top" | "weakest" | string;
  from?: "hand" | "deck" | "discard" | "eventArea" | string;
  to?: "hand" | "deck" | "discard" | "eventArea" | string;
  effects?: EffectSpec[];
  condition?: unknown;
  [key: string]: unknown;
}

export interface CardDefinition {
  id: string;
  /** Canonical rules identity shared by art variants. */
  cardNo?: string;
  name: string;
  nameJp?: string;
  legacyName?: string;
  file?: string;
  kind?: CardKind;
  /** Compatibility only. New catalogs must use kind. */
  type?: LegacyCardType;
  stats?: CardStats | null;
  playableAs?: CharacterAction[];
  timings?: string[];
  effectSpec?: EffectSpec | EffectSpec[] | null;
  copies?: number;
  effectThai?: string;
  /** Official rules text (Japanese) and localized copies, used only to detect
   *  whether a card carries a special ability that the engine must model. */
  effectSourceJa?: string;
  effectPlainThai?: string;
  translationStatus?: string;
  automationLevel?: string;
}

export interface CardInstance {
  uid: string;
  cardId: string;
  cardNo: string;
  owner: PlayerKey;
}

export type CardReference = Pick<CardInstance, "uid" | "cardId"> & {
  cardNo?: string;
  owner?: PlayerKey;
};

export interface PlayerState {
  key: PlayerKey;
  name: string;
  deck: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
  eventArea: CardInstance[];
  setCards: CardInstance[];
  score: number;
  setsWon: number;
  lostSets: number;
  hiddenHandCount: number;
  hiddenDeckCount: number;
  hiddenSetCardCount: number;
}

export interface CourtPlay {
  player: PlayerKey;
  /** The Character on top of this court stack. */
  card: CardInstance;
  action: CharacterAction;
  power: number;
  /**
   * Guts (ガッツ) stacked beneath the Character, oldest first (§8-3-1-1): when a
   * Character is placed on an existing Character, the old one becomes Guts here
   * instead of being discarded. Card ownership (uid prefix) is preserved.
   */
  guts?: CardInstance[];
}

export interface CourtState {
  serve: CourtPlay | null;
  receive: CourtPlay | null;
  toss: CourtPlay | null;
  /** Compatibility alias for clients that called toss "set". */
  set: CourtPlay | null;
  attack: CourtPlay | null;
  /** Most recently committed blocker. */
  block: CourtPlay | null;
  /** BREAK permits combined blockers. */
  blockers: CourtPlay[];
}

export interface PendingPower {
  servePower: number;
  tossPower: number;
  /** Compatibility alias for tossPower. */
  setPower: number;
  attackPower: number;
  blockPower: number;
  offensePower: number;
  counterOffenseBonus: number;
  offensePlayer: PlayerKey | null;
  defenseRoute: DefenseRoute | null;
  /**
   * Where the incoming ball the defender must answer came from (§5-6-2): a
   * defender may choose Block ONLY when the ball is from an "attack"; a "serve"
   * or a "block" return must be received. `null` before any ball is in play.
   */
  ballOrigin: BallOrigin | null;
}

export type PlayerBonuses = Record<CharacterAction, number>;

export interface MatchRules {
  deckSize: 40;
  eventLimit: 8;
  startingHandSize: 6;
  faceDownSetCards: 2;
  lossesToLoseMatch: 3;
  /** Compatibility fields; a BREAK set is one resolved rally. */
  pointsToWinSet: 1;
  winBy: 1;
  setsToWinMatch: 3;
}

export interface SetResult {
  setNumber: number;
  winner: PlayerKey;
  loser: PlayerKey;
  reason: string;
  p1Score: number;
  p2Score: number;
}

export type GameEventType =
  | "match-start"
  | "card-played"
  | "event"
  | "event-unmodeled"
  | "defense-chosen"
  | "choice"
  | "draw"
  | "discard"
  | "recycle"
  | "point"
  | "set-lost"
  | "set"
  | "match-end";

export interface GameEvent {
  turn: number;
  type: GameEventType;
  message: string;
  actor?: PlayerKey;
  cardId?: string;
  cardNo?: string;
  value?: number;
  winner?: PlayerKey;
  loser?: PlayerKey;
}

export interface PendingChoice {
  id: string;
  player: PlayerKey;
  resumePlayer: PlayerKey;
  kind: "discard" | "recover";
  sourceCardId: string;
  candidateUids: string[];
  min: number;
  max: number;
  remainingEffects: EffectSpec[];
}

export interface MatchState {
  [key: string]: unknown;
  id: string;
  status: "playing" | "finished";
  rulesetVersion: string;
  catalogVersion: string;
  phase: GamePhase;
  activePlayer: PlayerKey;
  server: PlayerKey;
  setNumber: number;
  rally: number;
  turn: number;
  players: Record<PlayerKey, PlayerState>;
  court: CourtState;
  pending: PendingPower;
  pendingChoice: PendingChoice | null;
  bonuses: Record<PlayerKey, PlayerBonuses>;
  setHistory: SetResult[];
  lastPointWinner: PlayerKey | null;
  lastSetLoser: PlayerKey | null;
  winner: PlayerKey | null;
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

export type GameCommand =
  | { type: "playCard"; uid: string; mode?: CardPlayMode; modes?: CardPlayMode[] }
  | { type: "chooseDefense"; route: DefenseRoute }
  | { type: "finishBlock" }
  | { type: "pass" }
  | { type: "lost"; reason?: string }
  | {
      type: "resolveChoice";
      choiceId: string;
      cardUids: string[];
      min?: number;
      max?: number;
      candidateUids?: string[];
    };

export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GameRuleError";
  }
}

export const MATCH_RULES: MatchRules = Object.freeze({
  deckSize: 40,
  eventLimit: 8,
  startingHandSize: 6,
  faceDownSetCards: 2,
  lossesToLoseMatch: 3,
  pointsToWinSet: 1,
  winBy: 1,
  setsToWinMatch: 3,
});

const ACTIONS: readonly CharacterAction[] = [
  "serve",
  "block",
  "receive",
  "toss",
  "attack",
];

const rawCatalog = rawCards as unknown as CardDefinition[];
const catalog: Record<string, CardDefinition> = {};
const catalogByCardNo: Record<string, CardDefinition[]> = {};
for (const raw of rawCatalog) {
  catalog[raw.id] = raw;
  const cardNo = rulesIdentity(raw);
  (catalogByCardNo[cardNo] ??= []).push(raw);
}

export const CARD_DEFINITIONS: Readonly<Record<string, CardDefinition>> =
  Object.freeze(catalog);
export const CARD_DEFINITIONS_BY_CARD_NO: Readonly<Record<string, CardDefinition[]>> =
  Object.freeze(catalogByCardNo);
export const CATALOG_VERSION = `catalog-${hashString(
  rawCatalog
    .map((card) => `${card.id}:${rulesIdentity(card)}:${getCardKind(card)}`)
    .sort()
    .join("|"),
).toString(36)}`;

const emptyCourt = (): CourtState => ({
  serve: null,
  receive: null,
  toss: null,
  set: null,
  attack: null,
  block: null,
  blockers: [],
});

const emptyPending = (): PendingPower => ({
  servePower: 0,
  tossPower: 0,
  setPower: 0,
  attackPower: 0,
  blockPower: 0,
  offensePower: 0,
  counterOffenseBonus: 0,
  offensePlayer: null,
  defenseRoute: null,
  ballOrigin: null,
});

const emptyBonuses = (): PlayerBonuses => ({
  serve: 0,
  block: 0,
  receive: 0,
  toss: 0,
  attack: 0,
});

export function getCardDefinition(cardId: string): CardDefinition | undefined {
  return CARD_DEFINITIONS[cardId];
}

export function getCardKind(definition: CardDefinition): CardKind {
  if (definition.kind === "character" || definition.kind === "event") {
    return definition.kind;
  }
  if (definition.type === "tactic" || definition.type === "event") return "event";
  return "character";
}

export function getCardRulesIdentity(card: CardDefinition | string): string {
  const definition = typeof card === "string" ? CARD_DEFINITIONS[card] : card;
  return definition ? rulesIdentity(definition) : String(card);
}

/** Null/missing is a dash and illegal; numeric zero remains legal. */
export function getCharacterStat(
  definition: CardDefinition,
  action: CharacterAction,
): number | null {
  if (getCardKind(definition) !== "character" || !definition.stats) return null;
  const legacy = definition.kind === undefined;
  if (legacy && action === "serve" && definition.stats.canServe === false) return null;
  const value =
    action === "toss"
      ? definition.stats.toss ?? definition.stats.set
      : definition.stats[action];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function isCharacterPlayableAs(
  definition: CardDefinition,
  action: CharacterAction,
): boolean {
  if (definition.playableAs && !definition.playableAs.includes(action)) {
    return false;
  }
  return getCardKind(definition) === "character" &&
    getCharacterStat(definition, action) !== null;
}

/**
 * Official entrance Card-Name restrictions (総合ルール v1.05 §1-4-5-4-1).
 * Keyed on the Card Name (カード名, §2-6) — never UID, art variant, or filename:
 * - Toss character may not share a Card Name with the current Receive character.
 * - Attack character may not share a Card Name with the current Toss character.
 * - Block area may not contain two characters that share a Card Name.
 *
 * Note (§1-4-5-4-1): Attack vs Receive is intentionally NOT restricted, and the
 * restriction is per named pair — it is not a chain across all court slots.
 * Returns true when placing `definition` as `action` would be illegal by name.
 */
function courtPlayName(play: CourtPlay | null | undefined): string | null {
  if (!play) return null;
  // CardInstance carries no name; resolve the Card Name (§2-6) via the catalog.
  return CARD_DEFINITIONS[play.card.cardId]?.name ?? null;
}

function violatesEntranceNameRestriction(
  state: MatchState,
  definition: CardDefinition,
  action: CharacterAction,
): boolean {
  const name = definition.name;
  if (!name) return false;
  switch (action) {
    case "toss":
      return courtPlayName(state.court.receive) === name;
    case "attack":
      return courtPlayName(state.court.toss) === name;
    case "block":
      return state.court.blockers.some((blocker) => courtPlayName(blocker) === name);
    default:
      return false;
  }
}

/** Official Block-area capacity (総合ルール v1.05 §1-4-5-4-1, §3-6-3): a Block
 *  may hold at most 3 blockers (1 Center + up to 2 Side). */
export const MAX_BLOCKERS = 3;

/** True when placing another card as `action` would exceed the Block capacity. */
function blockAreaFull(state: MatchState, action: CharacterAction): boolean {
  return action === "block" && state.court.blockers.length >= MAX_BLOCKERS;
}

export interface ValidateDeckOptions {
  /** Verified Match: reject any card whose full behavior is not modeled. */
  verified?: boolean;
}

export function validateDeck(
  player: PlayerKey,
  ids: readonly string[],
  options: ValidateDeckOptions = {},
): void {
  if (ids.length !== MATCH_RULES.deckSize) {
    throw new GameRuleError(`เด็ค ${player} ต้องมี ${MATCH_RULES.deckSize} ใบพอดี`);
  }
  let eventCount = 0;
  const unverified: string[] = [];
  for (const id of ids) {
    const definition = CARD_DEFINITIONS[id];
    if (!definition) throw new GameRuleError(`ไม่พบข้อมูลการ์ด ${id}`);
    if (getCardKind(definition) === "event") eventCount += 1;
    if (options.verified && !isCardVerified(id)) {
      unverified.push(getCardRulesIdentity(definition));
    }
  }
  if (eventCount > MATCH_RULES.eventLimit) {
    throw new GameRuleError(
      `เด็ค ${player} มี Event ได้ไม่เกิน ${MATCH_RULES.eventLimit} ใบ`,
    );
  }
  if (unverified.length > 0) {
    const shown = [...new Set(unverified)].slice(0, 5).join(", ");
    throw new GameRuleError(
      `เด็ค ${player} มีการ์ดที่ยังไม่รองรับใน Verified Match: ${shown}`,
    );
  }
}

// --- Typed effect vocabulary -------------------------------------------------
//
// Operations the resolution queue (applyEffectQueue) actually models today.
// A card is only "verified" if it needs none of the PLANNED ops below and has
// no unmodeled rules text. Unknown/planned ops resolve as a logged safe no-op
// and can never be used in Verified Mode.
export const SUPPORTED_EFFECT_OPS: readonly string[] = Object.freeze([
  "sequence",
  "draw",
  "drawcards",
  "modifypower",
  "addpower",
  "bonus",
  "discard",
  "discardcards",
  "recover",
  "recoverfromdiscard",
  "returnfromdiscard",
  "movecard",
]);

// Vocabulary the effect DSL reserves but does NOT resolve yet. Present so the
// support matrix and backlog stay honest instead of silently no-op.
export const PLANNED_EFFECT_OPS: readonly string[] = Object.freeze([
  "reveal",
  "search",
  "reorder",
  "chooseTarget",
  "delayed",
  "passive",
  "replacement",
  "guts",
  "payGuts",
  "courtManipulation",
]);

const GUTS_TEXT = /ガッツ|กัตส์/;
const TRIVIAL_EFFECT_TEXT = new Set([
  "",
  "-",
  "—",
  "ー",
  "なし",
  "–",
  "ไม่มีเอฟเฟกต์เพิ่มเติม",
]);

/** The Japanese source text is authoritative; a dash there means no ability,
 *  regardless of localized placeholder copies. Localized text is consulted only
 *  when the source is absent entirely. */
function effectText(definition: CardDefinition): string {
  const ja = (definition.effectSourceJa ?? "").trim();
  if (ja.length > 0) return TRIVIAL_EFFECT_TEXT.has(ja) ? "" : ja;
  const localized = (definition.effectThai ?? definition.effectPlainThai ?? "").trim();
  return localized.length > 0 && !TRIVIAL_EFFECT_TEXT.has(localized) ? localized : "";
}

export function cardHasEffectText(definition: CardDefinition): boolean {
  return effectText(definition).length > 0;
}

export function cardHasEffectSpec(definition: CardDefinition): boolean {
  const spec = definition.effectSpec;
  if (!spec) return false;
  return Array.isArray(spec) ? spec.length > 0 : Object.keys(spec).length > 0;
}

export type CardSupportReason =
  | "vanilla-core-rules"
  | "partial-effect-spec"
  | "guts-required"
  | "unmodeled-effect-text";

export interface CardSupport {
  cardId: string;
  cardNo: string;
  kind: CardKind;
  verified: boolean;
  reason: CardSupportReason;
  hasEffectText: boolean;
  hasEffectSpec: boolean;
}

/**
 * A card is Verified only when its complete behavior is guaranteed correct:
 * pure stats with no special ability text and no effectSpec. Cards with an
 * effectSpec are excluded because current specs approximate the official text
 * (they drop Guts payment and conditional clauses), and text-only cards are
 * unmodeled silent no-ops. Correctness of Verified Mode outranks coverage.
 */
export function getCardSupport(cardId: string): CardSupport {
  const definition = CARD_DEFINITIONS[cardId];
  if (!definition) {
    return {
      cardId,
      cardNo: cardId,
      kind: "character",
      verified: false,
      reason: "unmodeled-effect-text",
      hasEffectText: false,
      hasEffectSpec: false,
    };
  }
  const hasText = cardHasEffectText(definition);
  const hasSpec = cardHasEffectSpec(definition);
  const verified = !hasText && !hasSpec;
  let reason: CardSupportReason;
  if (verified) reason = "vanilla-core-rules";
  else if (hasSpec) reason = "partial-effect-spec";
  else if (GUTS_TEXT.test(effectText(definition))) reason = "guts-required";
  else reason = "unmodeled-effect-text";
  return {
    cardId,
    cardNo: getCardRulesIdentity(definition),
    kind: getCardKind(definition),
    verified,
    reason,
    hasEffectText: hasText,
    hasEffectSpec: hasSpec,
  };
}

export const VERIFIED_CARD_POOL: ReadonlySet<string> = Object.freeze(
  new Set(
    Object.keys(CARD_DEFINITIONS).filter((cardId) => getCardSupport(cardId).verified),
  ),
) as ReadonlySet<string>;

export function isCardVerified(cardId: string): boolean {
  return VERIFIED_CARD_POOL.has(cardId);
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
  const shuffledP1 = shuffleWithState(instantiateDeck("p1", p1DeckIds), rngState);
  rngState = shuffledP1.rngState;
  const shuffledP2 = shuffleWithState(instantiateDeck("p2", p2DeckIds), rngState);
  rngState = shuffledP2.rngState;
  const serverRoll = nextRandom(rngState);
  rngState = serverRoll.rngState;
  const server: PlayerKey = serverRoll.value < 0.5 ? "p1" : "p2";

  const state: MatchState = {
    id: `match-${seed.toString(36)}-${hashString(
      p1DeckIds.concat(p2DeckIds).join("|"),
    ).toString(36)}`,
    status: "playing",
    rulesetVersion: RULESET_VERSION,
    catalogVersion: CATALOG_VERSION,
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
    pendingChoice: null,
    bonuses: { p1: emptyBonuses(), p2: emptyBonuses() },
    setHistory: [],
    lastPointWinner: null,
    lastSetLoser: null,
    winner: null,
    rngState,
    rules: MATCH_RULES,
    log: [],
    events: [],
  };

  reserveFaceDownSetCards(state, "p1");
  reserveFaceDownSetCards(state, "p2");
  drawToHandSize(state, "p1", state.rules.startingHandSize);
  drawToHandSize(state, "p2", state.rules.startingHandSize);
  pushEvent(state, {
    type: "match-start",
    message: `${state.players[server].name} เริ่มเสิร์ฟ`,
    actor: server,
  });
  return state;
}

export function getCardPlayModes(
  state: MatchState,
  actor: PlayerKey,
  cardInstance: CardReference,
): CardPlayMode[] {
  if (state.status !== "playing" || state.phase === "finished") return [];
  if (state.pendingChoice || state.activePlayer !== actor) return [];
  if (cardInstance.owner !== undefined && cardInstance.owner !== actor) return [];
  if (!state.players[actor].hand.some((card) => card.uid === cardInstance.uid)) return [];
  const definition = CARD_DEFINITIONS[cardInstance.cardId];
  if (!definition) return [];

  const modes: CardPlayMode[] = [];
  if (
    isActionPhase(state.phase) &&
    isCharacterPlayableAs(definition, state.phase) &&
    !violatesEntranceNameRestriction(state, definition, state.phase) &&
    !blockAreaFull(state, state.phase)
  ) {
    modes.push("action");
  }
  if (getCardKind(definition) === "event") {
    if (timingAllows(definition, state.phase)) modes.push("event");
  } else if (
    hasNoCharacterStats(definition) &&
    definition.timings &&
    definition.timings.length > 0 &&
    timingAllows(definition, state.phase)
  ) {
    // Official all-dash CHARACTER cards enter Event Area instead of an action.
    modes.push("event");
  }
  return modes;
}

export function legalCard(
  state: MatchState,
  actor: PlayerKey,
  cardInstance: CardReference,
): boolean {
  return getCardPlayModes(state, actor, cardInstance).length > 0;
}

export function getLegalCommands(state: MatchState, actor: PlayerKey): GameCommand[] {
  if (state.status !== "playing" || state.phase === "finished") return [];
  if (state.pendingChoice) {
    if (state.pendingChoice.player !== actor) return [];
    return [{
      type: "resolveChoice",
      choiceId: state.pendingChoice.id,
      cardUids: [],
      min: state.pendingChoice.min,
      max: state.pendingChoice.max,
      candidateUids: [...state.pendingChoice.candidateUids],
    }];
  }
  if (state.activePlayer !== actor) return [];

  const commands: GameCommand[] = [];
  if (state.phase === "defense") {
    commands.push({ type: "chooseDefense", route: "receive" });
    // §5-6-2: Block may be chosen ONLY against an incoming Attack; a serve or a
    // block return must be received.
    if (state.pending.ballOrigin === "attack") {
      commands.push({ type: "chooseDefense", route: "block" });
    }
    commands.push({ type: "lost", reason: "ไม่สามารถเลือกแนวรับที่เล่นต่อได้" });
    return commands;
  }
  if (state.phase === "draw") {
    commands.push({ type: "pass" });
  }
  for (const card of state.players[actor].hand) {
    const modes = getCardPlayModes(state, actor, card);
    if (modes.length > 0) commands.push({ type: "playCard", uid: card.uid, modes });
  }
  if (state.phase === "draw") return commands;
  if (state.phase === "block" && state.court.blockers.length > 0) {
    commands.push({ type: "finishBlock" });
  }
  commands.push({ type: "lost", reason: "ไม่มี Character ที่ใช้ในจังหวะบังคับ" });
  return commands;
}

export function applyCommand(
  state: MatchState,
  actor: PlayerKey,
  command: GameCommand,
): MatchState {
  switch (command.type) {
    case "playCard":
      return playCard(state, actor, command.uid, command.mode);
    case "chooseDefense":
      return chooseDefense(state, actor, command.route);
    case "finishBlock":
      return finishBlock(state, actor);
    case "pass":
      return passAction(state, actor);
    case "lost":
      return declareLost(state, actor, command.reason);
    case "resolveChoice":
      return resolveChoice(state, actor, command.choiceId, command.cardUids);
  }
}

export function playCard(
  state: MatchState,
  actor: PlayerKey,
  uid: string,
  requestedMode?: CardPlayMode,
): MatchState {
  const card = state.players[actor]?.hand.find((candidate) => candidate.uid === uid);
  if (!card) throw new GameRuleError("ไม่พบการ์ดใบนี้ในมือผู้เล่น");
  const modes = getCardPlayModes(state, actor, card);
  const mode = requestedMode ?? (modes.includes("action") ? "action" : modes[0]);
  if (!mode || !modes.includes(mode)) {
    throw new GameRuleError("การ์ดใบนี้ใช้ไม่ได้ในจังหวะปัจจุบัน");
  }

  const draft = cloneMatch(state);
  const playedCard = removeCardFromHand(draft, actor, uid);
  const definition = CARD_DEFINITIONS[playedCard.cardId];
  draft.turn += 1;
  if (mode === "event") {
    playIntoEventArea(draft, actor, playedCard, definition);
    return draft;
  }
  if (!isActionPhase(draft.phase)) {
    throw new GameRuleError("จังหวะนี้ต้องเลือกแนวรับก่อนเล่น Character");
  }
  playCharacterAction(draft, actor, playedCard, definition, draft.phase);
  return draft;
}

export function chooseDefense(
  state: MatchState,
  actor: PlayerKey,
  route: DefenseRoute,
): MatchState {
  assertTurn(state, actor);
  if (state.pendingChoice) throw new GameRuleError("ต้องแก้ตัวเลือกที่ค้างอยู่ก่อน");
  if (state.phase !== "defense") throw new GameRuleError("ขณะนี้ไม่ใช่จังหวะเลือกแนวรับ");
  if (route !== "receive" && route !== "block") {
    throw new GameRuleError("แนวรับต้องเป็น Receive หรือ Block");
  }
  if (route === "block" && state.pending.ballOrigin !== "attack") {
    throw new GameRuleError(
      "เลือก Block ได้เฉพาะเมื่อบอลที่เข้ามาเป็นการโจมตี (Attack) เท่านั้น (กติกา §5-6-2)",
    );
  }
  const draft = cloneMatch(state);
  draft.pending.defenseRoute = route;
  draft.phase = route === "receive" ? "draw" : "block";
  if (route === "receive") {
    drawCards(draft, actor, 1);
  } else {
    discardCurrentBlockers(draft);
    draft.pending.blockPower = 0;
  }
  pushEvent(draft, {
    type: "defense-chosen",
    message: `${draft.players[actor].name} เลือกแนวรับ ${route.toUpperCase()}`,
    actor,
  });
  return draft;
}

export function finishBlock(state: MatchState, actor: PlayerKey): MatchState {
  assertTurn(state, actor);
  if (state.pendingChoice) throw new GameRuleError("ต้องแก้ตัวเลือกที่ค้างอยู่ก่อน");
  if (state.phase !== "block") throw new GameRuleError("ขณะนี้ไม่ใช่จังหวะรวม Block");
  const draft = cloneMatch(state);
  const offense = draft.pending.offensePlayer ?? otherPlayer(actor);
  const blockPower = draft.pending.blockPower;
  const offensePower = draft.pending.offensePower;
  if (draft.court.blockers.length === 0) {
    throw new GameRuleError("ต้องลง Character ในพื้นที่ Block อย่างน้อย 1 ใบ");
  }
  if (blockPower >= offensePower) {
    // §5-17-4: a successful Block's offense is 0 plus modifiers, which may be
    // negative (§2-8-3) — do not clamp.
    const counterOffense = draft.pending.counterOffenseBonus;
    discardCurrentBlockers(draft);
    draft.pending.offensePower = counterOffense;
    draft.pending.blockPower = 0;
    draft.pending.counterOffenseBonus = 0;
    draft.pending.offensePlayer = actor;
    draft.pending.defenseRoute = null;
    // §5-6-2: the returned ball is a Block, not an Attack, so the opponent must
    // Receive it — they cannot Block a block return.
    draft.pending.ballOrigin = "block";
    draft.phase = "defense";
    draft.activePlayer = offense;
    pushEvent(draft, {
      type: "card-played",
      message: `${draft.players[actor].name} Block สำเร็จ (${blockPower} >= ${offensePower}) และเปลี่ยนเป็นฝ่ายบุกด้วยพลัง ${counterOffense}`,
      actor,
      value: counterOffense,
    });
    return draft;
  }
  resolveSetLoss(
    draft,
    actor,
    offense,
    `Block ไม่สำเร็จ (${blockPower} < ${offensePower})`,
  );
  return draft;
}

/** Pass commits Block, or records Lost when no required Character is legal. */
export function passAction(state: MatchState, actor: PlayerKey): MatchState {
  assertTurn(state, actor);
  if (state.phase === "draw") {
    const draft = cloneMatch(state);
    draft.phase = "receive";
    return draft;
  }
  if (state.phase === "block") {
    if (state.court.blockers.length === 0) {
      return declareLost(state, actor, "ไม่ได้ลง Character ในพื้นที่ Block");
    }
    return finishBlock(state, actor);
  }
  if (state.phase === "defense") {
    return declareLost(state, actor, "ผ่านโดยไม่เลือกแนวรับ");
  }
  if (hasLegalCharacterAction(state, actor)) {
    throw new GameRuleError("ยังมี Character ที่ใช้ในจังหวะนี้ได้ จึงยังผ่านไม่ได้");
  }
  return declareLost(state, actor, "ไม่มี Character ที่ใช้ในจังหวะบังคับ");
}

/** Explicit Lost action; also permits conceding the current set. */
export function declareLost(
  state: MatchState,
  actor: PlayerKey,
  reason = "ไม่สามารถเล่น Character ที่จังหวะนี้ต้องการได้",
): MatchState {
  assertTurn(state, actor);
  if (state.pendingChoice) throw new GameRuleError("ต้องแก้ตัวเลือกที่ค้างอยู่ก่อน");
  const draft = cloneMatch(state);
  resolveSetLoss(draft, actor, otherPlayer(actor), reason);
  return draft;
}

export function resolveChoice(
  state: MatchState,
  actor: PlayerKey,
  choiceId: string,
  selectedUids: readonly string[],
): MatchState {
  const choice = state.pendingChoice;
  if (!choice || choice.id !== choiceId) throw new GameRuleError("ไม่พบตัวเลือกที่ต้องแก้");
  if (choice.player !== actor) throw new GameRuleError("ตัวเลือกนี้เป็นของผู้เล่นอีกฝ่าย");
  const unique = [...new Set(selectedUids)];
  if (unique.length < choice.min || unique.length > choice.max) {
    throw new GameRuleError(`ต้องเลือกการ์ด ${choice.min}-${choice.max} ใบ`);
  }
  if (unique.some((uid) => !choice.candidateUids.includes(uid))) {
    throw new GameRuleError("มีการ์ดที่ไม่อยู่ในตัวเลือกที่อนุญาต");
  }

  const draft = cloneMatch(state);
  const pending = draft.pendingChoice!;
  if (pending.kind === "discard") {
    for (const uid of unique) moveCardByUid(draft.players[actor], "hand", "discard", uid);
  } else {
    for (const uid of unique) moveCardByUid(draft.players[actor], "discard", "hand", uid);
  }
  draft.pendingChoice = null;
  draft.activePlayer = pending.resumePlayer;
  pushEvent(draft, {
    type: "choice",
    message: `${draft.players[actor].name} แก้ตัวเลือกจากเอฟเฟกต์แล้ว`,
    actor,
    cardId: pending.sourceCardId,
    value: unique.length,
  });
  applyEffectQueue(
    draft,
    pending.resumePlayer,
    pending.remainingEffects,
    pending.sourceCardId,
    true,
  );
  return draft;
}

/** Public reducer hook for reusable, data-driven Event effects. */
export function applyEffectSpec(
  state: MatchState,
  actor: PlayerKey,
  effectSpec: EffectSpec | EffectSpec[],
  sourceCardId = "system-effect",
): MatchState {
  if (state.status !== "playing") throw new GameRuleError("การแข่งขันจบแล้ว");
  const draft = cloneMatch(state);
  applyEffectQueue(draft, actor, flattenEffects(asEffectArray(effectSpec)), sourceCardId, true);
  return draft;
}

export function chooseAiCommand(
  state: MatchState,
  actor: PlayerKey,
  difficulty: AiDifficulty,
): GameCommand | null {
  const commands = getLegalCommands(state, actor);
  if (commands.length === 0) return null;
  if (state.pendingChoice) {
    const command = commands[0];
    if (command?.type !== "resolveChoice") return null;
    const count = command.min ?? 0;
    return { ...command, cardUids: (command.candidateUids ?? []).slice(0, count) };
  }
  if (state.phase === "defense") return chooseAiDefense(state, actor, difficulty);
  if (
    state.phase === "block" &&
    state.court.blockers.length > 0 &&
    state.pending.blockPower >= state.pending.offensePower
  ) {
    return { type: "finishBlock" };
  }

  const cardCommands = commands.filter(
    (command): command is Extract<GameCommand, { type: "playCard" }> =>
      command.type === "playCard",
  );
  const actionCommands = cardCommands.filter((command) => command.modes?.includes("action"));
  const modeledEvents = cardCommands.filter((command) => {
    if (!command.modes?.includes("event")) return false;
    const card = state.players[actor].hand.find((candidate) => candidate.uid === command.uid);
    return Boolean(card && CARD_DEFINITIONS[card.cardId]?.effectSpec);
  });

  if (actionCommands.length > 0) {
    if (difficulty === "rookie") {
      return actionCommands[stableChoiceIndex(state, actor, actionCommands.length)] ?? null;
    }
    const action = isActionPhase(state.phase) ? state.phase : "receive";
    return [...actionCommands].sort((left, right) =>
      commandPower(state, actor, right, action) - commandPower(state, actor, left, action) ||
      left.uid.localeCompare(right.uid)
    )[0] ?? null;
  }
  if (modeledEvents.length > 0) return modeledEvents[0] ?? null;
  if (state.phase === "draw") return { type: "pass" };
  if (state.phase === "block" && state.court.blockers.length > 0) {
    return { type: "finishBlock" };
  }
  return commands.find((command) => command.type === "lost") ?? null;
}

/** Compatibility helper. New clients must execute chooseAiCommand/applyCommand. */
export function chooseAiAction(
  state: MatchState,
  actor: PlayerKey,
  difficulty: AiDifficulty,
): string | null {
  const command = chooseAiCommand(state, actor, difficulty);
  return command?.type === "playCard" ? command.uid : null;
}

/** Hands/decks and both face-down Set Card identities remain hidden. */
export function sanitizeMatchForPlayer(state: MatchState, actor: PlayerKey): MatchState {
  if (actor !== "p1" && actor !== "p2") throw new GameRuleError("ผู้เล่นไม่ถูกต้อง");
  const sanitized = cloneMatch(state);
  for (const key of ["p1", "p2"] as const) {
    const source = state.players[key];
    const target = sanitized.players[key];
    target.deck = [];
    target.hiddenDeckCount = source.deck.length;
    target.setCards = [];
    target.hiddenSetCardCount = source.setCards.length;
    if (key === actor) {
      target.hiddenHandCount = 0;
    } else {
      target.hand = [];
      target.hiddenHandCount = source.hand.length;
    }
  }
  if (sanitized.pendingChoice && sanitized.pendingChoice.player !== actor) {
    sanitized.pendingChoice.candidateUids = [];
    sanitized.pendingChoice.remainingEffects = [];
  }
  sanitized.rngState = 0;
  return sanitized;
}

function instantiateDeck(owner: PlayerKey, ids: readonly string[]): CardInstance[] {
  return ids.map((cardId, index) => ({
    uid: `${owner}-${index + 1}-${cardId}`,
    cardId,
    cardNo: getCardRulesIdentity(cardId),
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
    eventArea: [],
    setCards: [],
    score: 0,
    setsWon: 0,
    lostSets: 0,
    hiddenHandCount: 0,
    hiddenDeckCount: 0,
    hiddenSetCardCount: 0,
  };
}

function reserveFaceDownSetCards(state: MatchState, actor: PlayerKey): void {
  const player = state.players[actor];
  for (let count = 0; count < state.rules.faceDownSetCards; count += 1) {
    const card = player.deck.pop();
    if (!card) throw new GameRuleError("เด็คมีการ์ดไม่พอสำหรับวาง Set Card");
    player.setCards.push(card);
  }
}

function playIntoEventArea(
  state: MatchState,
  actor: PlayerKey,
  card: CardInstance,
  definition: CardDefinition,
): void {
  state.players[actor].eventArea.push(card);
  pushEvent(state, {
    type: "event",
    message: `${state.players[actor].name} ใช้ ${definition.name} ใน Event Area`,
    actor,
    cardId: definition.id,
    cardNo: rulesIdentity(definition),
  });
  if (!definition.effectSpec) {
    pushEvent(state, {
      type: "event-unmodeled",
      message: `${definition.name} ยังไม่มี effectSpec จึงแก้ผลแบบปลอดภัยโดยไม่เปลี่ยนสถานะ`,
      actor,
      cardId: definition.id,
      cardNo: rulesIdentity(definition),
    });
    return;
  }
  const specs = selectTriggeredEffects(definition.effectSpec, "onPlay", false);
  applyEffectQueue(state, actor, flattenEffects(specs), definition.id, true);
}

function playCharacterAction(
  state: MatchState,
  actor: PlayerKey,
  card: CardInstance,
  definition: CardDefinition,
  action: CharacterAction,
): void {
  const stat = getCharacterStat(definition, action);
  if (stat === null) throw new GameRuleError("Character ใบนี้เป็นขีดและใช้ในจังหวะนี้ไม่ได้");
  if (violatesEntranceNameRestriction(state, definition, action)) {
    throw new GameRuleError(
      "ชื่อการ์ดนี้ซ้ำกับ Character ก่อนหน้า (กติกา §1-4-5-4-1) จึงลงในจังหวะนี้ไม่ได้",
    );
  }
  if (blockAreaFull(state, action)) {
    throw new GameRuleError(
      `ลง Blocker ได้ไม่เกิน ${MAX_BLOCKERS} คน (กติกา §1-4-5-4-1)`,
    );
  }
  // §2-7-3/§2-8-3/§2-9-3: a base stat is never negative, but after effect
  // modifiers the resulting power may be negative — do not clamp.
  const power = stat + state.bonuses[actor][action];
  state.bonuses[actor][action] = 0;
  const play: CourtPlay = { player: actor, card, action, power };
  if (action === "block") {
    state.court.blockers.push(play);
    state.court.block = play;
    state.pending.blockPower += power;
  } else {
    // §8-3-1-1: a Character placed on an existing Character in the same area turns
    // the old one into Guts stacked beneath the new one (its own Guts carry over,
    // oldest first). Cards are never orphaned, preserving card conservation.
    const superseded = state.court[action];
    if (superseded && superseded.card.uid !== card.uid) {
      play.guts = [...(superseded.guts ?? []), superseded.card];
    }
    state.court[action] = play;
    if (action === "toss") state.court.set = play;
  }

  const triggered = selectTriggeredEffects(definition.effectSpec, `onUseAs:${action}`, true);
  if (triggered.length > 0) {
    applyEffectQueue(state, actor, flattenEffects(triggered), definition.id, false);
  }
  const finalPower = action === "block"
    ? state.court.blockers[state.court.blockers.length - 1]?.power ?? power
    : state.court[action]?.power ?? power;
  pushEvent(state, {
    type: "card-played",
    message: `${state.players[actor].name} ใช้ ${definition.name} เป็น ${action.toUpperCase()} (${finalPower})`,
    actor,
    cardId: definition.id,
    cardNo: rulesIdentity(definition),
    value: finalPower,
  });

  switch (action) {
    case "serve":
      state.pending.servePower = finalPower;
      state.pending.offensePower = finalPower;
      state.pending.counterOffenseBonus = 0;
      state.pending.offensePlayer = actor;
      state.pending.defenseRoute = null;
      state.pending.ballOrigin = "serve";
      state.phase = "defense";
      state.activePlayer = otherPlayer(actor);
      break;
    case "receive":
      if (finalPower < state.pending.offensePower) {
        resolveSetLoss(
          state,
          actor,
          state.pending.offensePlayer ?? otherPlayer(actor),
          `Receive ไม่สำเร็จ (${finalPower} < ${state.pending.offensePower})`,
        );
      } else {
        state.phase = "toss";
        state.activePlayer = actor;
      }
      break;
    case "toss":
      state.pending.tossPower = finalPower;
      state.pending.setPower = finalPower;
      state.phase = "attack";
      state.activePlayer = actor;
      break;
    case "attack":
      state.pending.attackPower = finalPower;
      state.pending.offensePower = state.pending.tossPower + finalPower;
      state.pending.counterOffenseBonus = 0;
      state.pending.offensePlayer = actor;
      state.pending.defenseRoute = null;
      state.pending.ballOrigin = "attack";
      state.phase = "defense";
      state.activePlayer = otherPlayer(actor);
      break;
    case "block":
      state.phase = "block";
      state.activePlayer = actor;
      break;
  }
}

function resolveSetLoss(
  state: MatchState,
  loser: PlayerKey,
  winner: PlayerKey,
  reason: string,
): void {
  moveSetCardsToDiscard(state);
  state.players[loser].lostSets += 1;
  state.players[winner].setsWon += 1;
  state.players[winner].score = state.players[winner].setsWon;
  state.lastPointWinner = winner;
  state.lastSetLoser = loser;
  state.setHistory.push({
    setNumber: state.setNumber,
    winner,
    loser,
    reason,
    p1Score: state.players.p1.setsWon,
    p2Score: state.players.p2.setsWon,
  });
  pushEvent(state, {
    type: "set-lost",
    message: `${state.players[loser].name} Lost: ${reason}`,
    actor: loser,
    loser,
    winner,
    value: state.players[loser].lostSets,
  });

  if (state.players[loser].lostSets >= state.rules.lossesToLoseMatch) {
    resetSetState(state);
    state.status = "finished";
    state.phase = "finished";
    state.activePlayer = winner;
    state.winner = winner;
    pushEvent(state, {
      type: "match-end",
      message: `${state.players[winner].name} ชนะ หลังคู่แข่ง Lost ครั้งที่ 3`,
      actor: winner,
      winner,
      loser,
    });
    return;
  }

  resetSetState(state);
  drawToHandSize(state, "p1", state.rules.startingHandSize);
  drawToHandSize(state, "p2", state.rules.startingHandSize);
  const recovered = state.players[loser].setCards.pop();
  if (recovered) state.players[loser].hand.push(recovered);
  state.server = winner;
  state.activePlayer = winner;
  state.phase = "serve";
  state.setNumber += 1;
  state.rally += 1;
  pushEvent(state, {
    type: "set",
    message: `${state.players[winner].name} ชนะเซตและเป็นฝ่ายเสิร์ฟ`,
    actor: winner,
    winner,
    loser,
    value: state.players[winner].setsWon,
  });
}

function resetSetState(state: MatchState): void {
  state.court = emptyCourt();
  state.pending = emptyPending();
  state.pendingChoice = null;
  state.bonuses = { p1: emptyBonuses(), p2: emptyBonuses() };
}

function discardCurrentBlockers(state: MatchState): void {
  for (const play of state.court.blockers) {
    discardCourtPlay(state, play);
  }
  state.court.blockers = [];
  state.court.block = null;
  state.pending.blockPower = 0;
}

/** Send a court play — its Character and any Guts beneath it — to the owning
 *  players' discard piles, so no card is orphaned (card conservation). */
function discardCourtPlay(state: MatchState, play: CourtPlay): void {
  state.players[play.player].discard.push(play.card);
  for (const guts of play.guts ?? []) {
    state.players[guts.owner].discard.push(guts);
  }
}

function moveSetCardsToDiscard(state: MatchState): void {
  const seen = new Set<string>();
  const plays: Array<CourtPlay | null> = [
    state.court.serve,
    state.court.receive,
    state.court.toss,
    state.court.attack,
    ...state.court.blockers,
  ];
  for (const play of plays) {
    if (!play || seen.has(play.card.uid)) continue;
    seen.add(play.card.uid);
    discardCourtPlay(state, play);
  }
  for (const key of ["p1", "p2"] as const) {
    state.players[key].discard.push(...state.players[key].eventArea);
    state.players[key].eventArea = [];
  }
}

function applyEffectQueue(
  state: MatchState,
  actor: PlayerKey,
  initialQueue: EffectSpec[],
  sourceCardId: string,
  allowChoice: boolean,
): void {
  const queue = [...initialQueue];
  while (queue.length > 0 && !state.pendingChoice) {
    const effect = queue.shift()!;
    if (!conditionAllows(state, actor, effect.condition)) continue;
    const op = normalizeToken(String(effect.op ?? effect.kind ?? ""));
    if (!op && effect.effects) {
      queue.unshift(...flattenEffects(effect.effects));
      continue;
    }
    const target = effectTarget(actor, effect.target);
    const count = positiveInteger(effect.count ?? effect.amount, 1);
    if (op === "draw" || op === "drawcards") {
      const drawn = drawCards(state, target, count);
      pushEvent(state, {
        type: "draw",
        message: `${state.players[target].name} จั่ว ${drawn} ใบ`,
        actor: target,
        cardId: sourceCardId,
        value: drawn,
      });
      continue;
    }
    if (op === "modifypower" || op === "addpower" || op === "bonus") {
      const amount = finiteNumber(effect.amount, 0);
      const statToken = normalizeToken(String(effect.stat ?? "current"));
      if (["counteroffense", "offenseafterblock", "blockcounter"].includes(statToken)) {
        state.pending.counterOffenseBonus += amount;
        continue;
      }
      const action = normalizeAction(effect.stat, state.phase);
      if (!action || amount === 0) {
        logUnmodeledEffect(state, actor, sourceCardId, effect);
        continue;
      }
      addPowerModifier(state, target, action, amount);
      continue;
    }
    if (op === "discard" || op === "discardcards") {
      const hand = state.players[target].hand;
      if (hand.length === 0) continue;
      const amount = Math.min(count, hand.length);
      const mode = normalizeToken(String(effect.mode ?? "choose"));
      if (mode === "random") {
        for (let index = 0; index < amount; index += 1) {
          moveCardAt(
            state.players[target],
            "hand",
            "discard",
            randomIndex(state, state.players[target].hand.length),
          );
        }
      } else if (!allowChoice) {
        logUnmodeledEffect(state, actor, sourceCardId, effect);
      } else {
        createPendingChoice(state, target, actor, "discard", sourceCardId, amount, queue);
      }
      continue;
    }
    if (
      op === "recover" ||
      op === "recoverfromdiscard" ||
      op === "returnfromdiscard" ||
      (op === "movecard" && effect.from === "discard" && effect.to === "hand")
    ) {
      const discard = state.players[target].discard;
      if (discard.length === 0) continue;
      const amount = Math.min(count, discard.length);
      const mode = normalizeToken(String(effect.mode ?? "choose"));
      if (mode === "top") {
        for (let index = 0; index < amount; index += 1) {
          moveCardAt(state.players[target], "discard", "hand", discard.length - 1);
        }
      } else if (!allowChoice) {
        logUnmodeledEffect(state, actor, sourceCardId, effect);
      } else {
        createPendingChoice(state, target, actor, "recover", sourceCardId, amount, queue);
      }
      continue;
    }
    if (op === "sequence") {
      queue.unshift(...flattenEffects(effect.effects ?? []));
      continue;
    }
    logUnmodeledEffect(state, actor, sourceCardId, effect);
  }
}

function createPendingChoice(
  state: MatchState,
  choicePlayer: PlayerKey,
  resumePlayer: PlayerKey,
  kind: PendingChoice["kind"],
  sourceCardId: string,
  amount: number,
  remainingEffects: EffectSpec[],
): void {
  const zone = kind === "discard"
    ? state.players[choicePlayer].hand
    : state.players[choicePlayer].discard;
  state.pendingChoice = {
    id: `choice-${state.turn}-${sourceCardId}-${kind}`,
    player: choicePlayer,
    resumePlayer,
    kind,
    sourceCardId,
    candidateUids: zone.map((card) => card.uid),
    min: amount,
    max: amount,
    remainingEffects: remainingEffects.map(cloneEffect),
  };
  state.activePlayer = choicePlayer;
}

function addPowerModifier(
  state: MatchState,
  target: PlayerKey,
  action: CharacterAction,
  amount: number,
): void {
  if (state.phase === action) {
    if (action === "block") {
      const last = state.court.blockers[state.court.blockers.length - 1];
      if (last?.player === target) {
        // §2-7-3/§2-8-3/§2-9-3: power may go negative after modifiers — no clamp.
        last.power += amount;
        state.court.block = last;
        state.pending.blockPower += amount;
        return;
      }
    } else {
      const play = state.court[action];
      if (play?.player === target) {
        play.power += amount;
        if (action === "toss") state.court.set = play;
        return;
      }
    }
  }
  state.bonuses[target][action] += amount;
}

function selectTriggeredEffects(
  input: CardDefinition["effectSpec"],
  wantedTrigger: string,
  requireTrigger: boolean,
): EffectSpec[] {
  const result: EffectSpec[] = [];
  for (const effect of asEffectArray(input)) {
    const triggers = effect.trigger === undefined
      ? []
      : Array.isArray(effect.trigger) ? effect.trigger : [effect.trigger];
    if (triggers.length === 0) {
      if (!requireTrigger) result.push(effect);
      continue;
    }
    if (triggers.some((trigger) => triggerMatches(trigger, wantedTrigger))) {
      if (!effect.op && !effect.kind && effect.effects) result.push(...effect.effects);
      else result.push(effect);
    }
  }
  return result;
}

function triggerMatches(actual: string, wanted: string): boolean {
  const left = normalizeToken(actual);
  const right = normalizeToken(wanted);
  if (left === right) return true;
  if (right.startsWith("onuseas")) {
    const action = right.slice("onuseas".length);
    return left === action || left === `on${action}` || left === `when${action}`;
  }
  return right === "onplay" && (left === "play" || left === "whenplayed");
}

function flattenEffects(effects: readonly EffectSpec[]): EffectSpec[] {
  const flat: EffectSpec[] = [];
  for (const effect of effects) {
    const op = normalizeToken(String(effect.op ?? effect.kind ?? ""));
    if (op === "sequence" && effect.effects) flat.push(...flattenEffects(effect.effects));
    else flat.push(effect);
  }
  return flat;
}

function asEffectArray(
  input: CardDefinition["effectSpec"] | EffectSpec | EffectSpec[],
): EffectSpec[] {
  if (!input) return [];
  return Array.isArray(input) ? input : [input];
}

function conditionAllows(state: MatchState, actor: PlayerKey, condition: unknown): boolean {
  if (condition === undefined || condition === null) return true;
  if (typeof condition === "string") {
    const normalized = normalizeToken(condition);
    if (normalized === "behind" || normalized === "isbehind") {
      return state.players[actor].setsWon < state.players[otherPlayer(actor)].setsWon;
    }
    return false;
  }
  if (typeof condition === "object") {
    const record = condition as Record<string, unknown>;
    const kind = normalizeToken(String(record.op ?? record.kind ?? ""));
    if (kind === "behind" || kind === "isbehind" || kind === "scorebehind") {
      return state.players[actor].setsWon < state.players[otherPlayer(actor)].setsWon;
    }
  }
  return false;
}

function logUnmodeledEffect(
  state: MatchState,
  actor: PlayerKey,
  sourceCardId: string,
  effect: EffectSpec,
): void {
  const op = String(effect.op ?? effect.kind ?? "unknown");
  pushEvent(state, {
    type: "event-unmodeled",
    message: `เอฟเฟกต์ ${op} ยังไม่รองรับ จึงข้ามอย่างปลอดภัย`,
    actor,
    cardId: sourceCardId,
  });
}

function timingAllows(definition: CardDefinition, phase: GamePhase): boolean {
  const timings = definition.timings;
  if (!timings || timings.length === 0) return getCardKind(definition) === "event";
  const phaseToken = normalizeToken(phase);
  return timings.some((timing) => {
    const token = normalizeToken(timing);
    return token === "any" || token === "all" || token === "*" ||
      token === phaseToken || token.includes(phaseToken);
  });
}

function hasLegalCharacterAction(state: MatchState, actor: PlayerKey): boolean {
  if (!isActionPhase(state.phase)) return false;
  const action = state.phase;
  if (blockAreaFull(state, action)) return false;
  return state.players[actor].hand.some((card) => {
    const definition = CARD_DEFINITIONS[card.cardId];
    return (
      definition &&
      isCharacterPlayableAs(definition, action) &&
      !violatesEntranceNameRestriction(state, definition, action)
    );
  });
}

function hasNoCharacterStats(definition: CardDefinition): boolean {
  if (getCardKind(definition) !== "character") return false;
  return ACTIONS.every((action) => getCharacterStat(definition, action) === null);
}

function chooseAiDefense(
  state: MatchState,
  actor: PlayerKey,
  difficulty: AiDifficulty,
): GameCommand {
  // §5-6-2: Block is legal only against an incoming Attack; otherwise the AI,
  // like the player, may only Receive. Never emit an illegal Block command.
  const canBlock = state.pending.ballOrigin === "attack";
  if (!canBlock) return { type: "chooseDefense", route: "receive" };
  if (difficulty === "rookie") {
    return {
      type: "chooseDefense",
      route: stableChoiceIndex(state, actor, 2) ? "block" : "receive",
    };
  }
  let bestReceive = -Infinity;
  let totalBlock = 0;
  for (const card of state.players[actor].hand) {
    const definition = CARD_DEFINITIONS[card.cardId];
    if (!definition) continue;
    const receive = getCharacterStat(definition, "receive");
    const block = getCharacterStat(definition, "block");
    if (receive !== null) bestReceive = Math.max(bestReceive, receive);
    if (block !== null) totalBlock += block;
  }
  const target = state.pending.offensePower;
  if (bestReceive >= target) return { type: "chooseDefense", route: "receive" };
  if (totalBlock >= target) return { type: "chooseDefense", route: "block" };
  return {
    type: "chooseDefense",
    route: totalBlock > bestReceive ? "block" : "receive",
  };
}

function commandPower(
  state: MatchState,
  actor: PlayerKey,
  command: Extract<GameCommand, { type: "playCard" }>,
  action: CharacterAction,
): number {
  const card = state.players[actor].hand.find((candidate) => candidate.uid === command.uid);
  const definition = card ? CARD_DEFINITIONS[card.cardId] : undefined;
  const stat = definition ? getCharacterStat(definition, action) : null;
  return stat === null ? -Infinity : stat + state.bonuses[actor][action];
}

function drawToHandSize(state: MatchState, actor: PlayerKey, handSize: number): void {
  drawCards(state, actor, Math.max(0, handSize - state.players[actor].hand.length));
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

function effectTarget(actor: PlayerKey, target: EffectSpec["target"]): PlayerKey {
  if (target === "opponent") return otherPlayer(actor);
  if (target === "p1" || target === "p2") return target;
  return actor;
}

function normalizeAction(value: unknown, phase: GamePhase): CharacterAction | null {
  if (value === "current" || value === undefined) return isActionPhase(phase) ? phase : null;
  const normalized = normalizeToken(String(value));
  if (normalized === "set") return "toss";
  return ACTIONS.find((action) => action === normalized) ?? null;
}

function removeCardFromHand(state: MatchState, actor: PlayerKey, uid: string): CardInstance {
  const hand = state.players[actor].hand;
  const index = hand.findIndex((card) => card.uid === uid);
  if (index < 0) throw new GameRuleError("ไม่พบการ์ดในมือ");
  return hand.splice(index, 1)[0];
}

function moveCardAt(
  player: PlayerState,
  from: "hand" | "discard",
  to: "hand" | "discard",
  index: number,
): void {
  const [card] = player[from].splice(index, 1);
  if (card) player[to].push(card);
}

function moveCardByUid(
  player: PlayerState,
  from: "hand" | "discard",
  to: "hand" | "discard",
  uid: string,
): void {
  const index = player[from].findIndex((card) => card.uid === uid);
  if (index < 0) throw new GameRuleError("การ์ดที่เลือกไม่ได้อยู่ในโซนที่กำหนด");
  moveCardAt(player, from, to, index);
}

function assertTurn(state: MatchState, actor: PlayerKey): void {
  if (state.status !== "playing" || state.phase === "finished") {
    throw new GameRuleError("การแข่งขันจบแล้ว");
  }
  if (state.activePlayer !== actor) throw new GameRuleError("ยังไม่ใช่ตาของผู้เล่นนี้");
}

function isActionPhase(phase: GamePhase): phase is CharacterAction {
  return ACTIONS.includes(phase as CharacterAction);
}

function otherPlayer(player: PlayerKey): PlayerKey {
  return player === "p1" ? "p2" : "p1";
}

function rulesIdentity(definition: CardDefinition): string {
  return definition.cardNo?.trim() || definition.id;
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9*]/g, "");
}

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function positiveInteger(value: unknown, fallback: number): number {
  return Math.max(0, Math.trunc(finiteNumber(value, fallback)));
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
      toss: cloneCourtPlay(state.court.toss),
      set: cloneCourtPlay(state.court.set),
      attack: cloneCourtPlay(state.court.attack),
      block: cloneCourtPlay(state.court.block),
      blockers: state.court.blockers.map((play) => cloneCourtPlay(play)!),
    },
    pending: { ...state.pending },
    pendingChoice: state.pendingChoice
      ? {
          ...state.pendingChoice,
          candidateUids: [...state.pendingChoice.candidateUids],
          remainingEffects: state.pendingChoice.remainingEffects.map(cloneEffect),
        }
      : null,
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
    eventArea: player.eventArea.map(cloneCard),
    setCards: player.setCards.map(cloneCard),
  };
}

function cloneCard(card: CardInstance): CardInstance {
  return { ...card };
}

function cloneCourtPlay(play: CourtPlay | null): CourtPlay | null {
  return play
    ? {
        ...play,
        card: cloneCard(play.card),
        guts: play.guts ? play.guts.map(cloneCard) : undefined,
      }
    : null;
}

function cloneEffect(effect: EffectSpec): EffectSpec {
  return {
    ...effect,
    effects: effect.effects?.map(cloneEffect),
    trigger: Array.isArray(effect.trigger) ? [...effect.trigger] : effect.trigger,
  };
}

function pushEvent(state: MatchState, event: Omit<GameEvent, "turn">): void {
  state.events.push({ ...event, turn: state.turn });
  state.log.push(event.message);
  if (state.events.length > 160) state.events.splice(0, state.events.length - 160);
  if (state.log.length > 160) state.log.splice(0, state.log.length - 160);
}

function stableChoiceIndex(state: MatchState, actor: PlayerKey, length: number): number {
  if (length <= 1) return 0;
  const salt = actor === "p1" ? 0x13579bdf : 0x2468ace0;
  return normalizeSeed(state.rngState ^ state.turn ^ salt) % length;
}

function randomIndex(state: MatchState, length: number): number {
  if (length <= 1) return 0;
  const random = nextRandom(state.rngState);
  state.rngState = random.rngState;
  return Math.min(length - 1, Math.floor(random.value * length));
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

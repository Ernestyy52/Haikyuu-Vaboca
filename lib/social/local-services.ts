import type {
  Challenge,
  ChallengeService,
  ChallengeSnapshot,
  FacingDirection,
  FriendEntry,
  FriendRequest,
  FriendService,
  FriendSnapshot,
  LobbyPlayer,
  MatchBridge,
  MatchBridgePayload,
  PlayerStatus,
  PositionUpdate,
  PresenceService,
  SocialServices,
} from "./types";

const BUS_NAME = "haikyu-social-local-v1";
const EVENT_KEY = "haikyu-social-local-event-v1";
const PRESENCE_PREFIX = "haikyu-social-presence-v1:";
const FRIENDS_KEY = "haikyu-social-friends-v1";
const CHALLENGES_KEY = "haikyu-social-challenges-v1";
const PRESENCE_TIMEOUT_MS = 15_000;
const HEARTBEAT_MS = 5_000;
const POSITION_THROTTLE_MS = 85;

type BusMessage = {
  sender: string;
  scope: "presence" | "friends" | "challenges" | "match";
  action: string;
  payload: unknown;
  timestamp: number;
};

const inBrowser = () => typeof window !== "undefined";
const now = () => Date.now();
const randomId = (prefix: string) => `${prefix}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;

function readJson<T>(key: string, fallback: T): T {
  if (!inBrowser()) return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (!inBrowser()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

class LocalBus {
  private channel: BroadcastChannel | null = null;
  private listeners = new Set<(message: BusMessage) => void>();

  constructor(private readonly sender: string) {
    if (!inBrowser()) return;
    if ("BroadcastChannel" in window) {
      this.channel = new BroadcastChannel(BUS_NAME);
      this.channel.addEventListener("message", (event: MessageEvent<BusMessage>) => this.receive(event.data));
    }
    window.addEventListener("storage", this.onStorage);
  }

  on(listener: (message: BusMessage) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(message: Omit<BusMessage, "sender" | "timestamp">): void {
    const event: BusMessage = { ...message, sender: this.sender, timestamp: now() };
    this.channel?.postMessage(event);
    if (!inBrowser()) return;
    try {
      window.localStorage.setItem(EVENT_KEY, JSON.stringify(event));
      window.localStorage.removeItem(EVENT_KEY);
    } catch {
      // BroadcastChannel remains the primary local transport when storage is unavailable.
    }
  }

  destroy(): void {
    this.channel?.close();
    if (inBrowser()) window.removeEventListener("storage", this.onStorage);
    this.listeners.clear();
  }

  private onStorage = (event: StorageEvent) => {
    if (event.key !== EVENT_KEY || !event.newValue) return;
    try {
      this.receive(JSON.parse(event.newValue) as BusMessage);
    } catch {
      // Ignore malformed messages from another tab.
    }
  };

  private receive(message: BusMessage): void {
    if (!message || message.sender === this.sender) return;
    this.listeners.forEach((listener) => listener(message));
  }
}

export function getLocalSessionId(): string {
  if (!inBrowser()) return "server-preview";
  const key = "haikyu-social-session-id-v1";
  const existing = window.sessionStorage.getItem(key);
  if (existing) return existing;
  const id = randomId("player");
  window.sessionStorage.setItem(key, id);
  return id;
}

export class LocalMockPresenceService implements PresenceService {
  private readonly bus: LocalBus;
  private players = new Map<string, LobbyPlayer>();
  private callbacks = new Set<(players: LobbyPlayer[]) => void>();
  private own: LobbyPlayer | null = null;
  private lastPublishedAt = 0;
  private heartbeat: number | null = null;
  private unsubscribeBus: (() => void) | null = null;

  constructor(private readonly playerId: string) {
    this.bus = new LocalBus(playerId);
  }

  async connect(player: LobbyPlayer): Promise<void> {
    this.own = { ...player, id: this.playerId, status: "online", updatedAt: now() };
    this.players.set(this.playerId, this.own);
    this.scanStoredPlayers();
    this.unsubscribeBus = this.bus.on((message) => this.onMessage(message));
    this.heartbeat = window.setInterval(() => {
      this.cleanupStalePlayers();
      this.publishOwn();
    }, HEARTBEAT_MS);
    this.publishOwn();
    this.notify();
  }

  async disconnect(): Promise<void> {
    if (this.own) {
      this.bus.emit({ scope: "presence", action: "remove", payload: { id: this.own.id } });
      if (inBrowser()) window.localStorage.removeItem(`${PRESENCE_PREFIX}${this.own.id}`);
    }
    if (this.heartbeat !== null) window.clearInterval(this.heartbeat);
    this.heartbeat = null;
    this.unsubscribeBus?.();
    this.unsubscribeBus = null;
    this.players.clear();
    this.own = null;
    this.bus.destroy();
    this.notify();
  }

  updatePosition(update: PositionUpdate): void {
    if (!this.own) return;
    const next: LobbyPlayer = {
      ...this.own,
      x: update.x,
      y: update.y,
      direction: update.direction,
      animation: update.animation,
      updatedAt: update.timestamp,
    };
    this.own = next;
    this.players.set(next.id, next);
    this.notify();
    if (update.timestamp - this.lastPublishedAt >= POSITION_THROTTLE_MS) this.publishOwn();
  }

  updateStatus(status: PlayerStatus): void {
    if (!this.own) return;
    this.own = { ...this.own, status, updatedAt: now() };
    this.players.set(this.own.id, this.own);
    this.publishOwn();
    this.notify();
  }

  subscribe(callback: (players: LobbyPlayer[]) => void): () => void {
    this.callbacks.add(callback);
    callback(this.snapshot());
    return () => this.callbacks.delete(callback);
  }

  private publishOwn(): void {
    if (!this.own) return;
    this.own = { ...this.own, updatedAt: now() };
    this.players.set(this.own.id, this.own);
    this.lastPublishedAt = this.own.updatedAt;
    writeJson(`${PRESENCE_PREFIX}${this.own.id}`, this.own);
    this.bus.emit({ scope: "presence", action: "upsert", payload: this.own });
  }

  private onMessage(message: BusMessage): void {
    if (message.scope !== "presence") return;
    if (message.action === "remove") {
      const id = (message.payload as { id?: string }).id;
      if (id) this.players.delete(id);
      this.notify();
      return;
    }
    if (message.action !== "upsert") return;
    this.applyPlayer(message.payload as LobbyPlayer);
  }

  private applyPlayer(player: LobbyPlayer): void {
    if (!player?.id || player.id === this.playerId) return;
    const current = this.players.get(player.id);
    if (current && current.updatedAt > player.updatedAt) return;
    this.players.set(player.id, player);
    this.cleanupStalePlayers();
    this.notify();
  }

  private scanStoredPlayers(): void {
    if (!inBrowser()) return;
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (!key?.startsWith(PRESENCE_PREFIX)) continue;
      const player = readJson<LobbyPlayer | null>(key, null);
      if (player) this.applyPlayer(player);
    }
  }

  private cleanupStalePlayers(): void {
    const staleBefore = now() - PRESENCE_TIMEOUT_MS;
    for (const [id, player] of this.players) {
      if (id !== this.playerId && player.updatedAt < staleBefore) this.players.delete(id);
    }
  }

  private snapshot(): LobbyPlayer[] {
    return [...this.players.values()].sort((left, right) => left.name.localeCompare(right.name));
  }

  private notify(): void {
    const players = this.snapshot();
    this.callbacks.forEach((callback) => callback(players));
  }
}

type FriendStore = {
  requests: FriendRequest[];
  friendships: Array<{ players: [string, string]; names: [string, string]; createdAt: number }>;
  blocks: Array<{ ownerId: string; targetId: string }>;
};

const emptyFriends = (): FriendStore => ({ requests: [], friendships: [], blocks: [] });

export class LocalMockFriendService implements FriendService {
  private readonly bus: LocalBus;
  private callbacks = new Set<(snapshot: FriendSnapshot) => void>();
  private unsubscribeBus: (() => void) | null = null;

  constructor(private readonly ownerId: string, private readonly ownerName: string) {
    this.bus = new LocalBus(ownerId);
    this.unsubscribeBus = this.bus.on((message) => {
      if (message.scope === "friends") this.notify();
    });
  }

  async sendFriendRequest(target: Pick<LobbyPlayer, "id" | "name">): Promise<void> {
    if (target.id === this.ownerId) throw new Error("You cannot add yourself.");
    const store = this.read();
    if (store.blocks.some((block) =>
      (block.ownerId === this.ownerId && block.targetId === target.id) ||
      (block.ownerId === target.id && block.targetId === this.ownerId),
    )) throw new Error("This player is blocked.");
    if (store.friendships.some((friendship) => friendship.players.includes(this.ownerId) && friendship.players.includes(target.id))) {
      throw new Error("Already friends.");
    }
    if (store.requests.some((request) =>
      request.fromId === this.ownerId && request.toId === target.id,
    )) throw new Error("Friend request already sent.");
    store.requests.push({
      id: randomId("friend"),
      fromId: this.ownerId,
      fromName: this.ownerName,
      toId: target.id,
      toName: target.name,
      createdAt: now(),
    });
    this.write(store);
  }

  async acceptFriendRequest(requestId: string): Promise<void> {
    const store = this.read();
    const request = store.requests.find((item) => item.id === requestId && item.toId === this.ownerId);
    if (!request) throw new Error("Friend request is no longer available.");
    store.requests = store.requests.filter((item) => item.id !== requestId);
    store.friendships.push({
      players: [request.fromId, request.toId],
      names: [request.fromName, request.toName],
      createdAt: now(),
    });
    this.write(store);
  }

  async declineFriendRequest(requestId: string): Promise<void> {
    const store = this.read();
    store.requests = store.requests.filter((item) => item.id !== requestId || item.toId !== this.ownerId);
    this.write(store);
  }

  async cancelFriendRequest(requestId: string): Promise<void> {
    const store = this.read();
    store.requests = store.requests.filter((item) => item.id !== requestId || item.fromId !== this.ownerId);
    this.write(store);
  }

  async removeFriend(playerId: string): Promise<void> {
    const store = this.read();
    store.friendships = store.friendships.filter((friendship) =>
      !(friendship.players.includes(this.ownerId) && friendship.players.includes(playerId)),
    );
    this.write(store);
  }

  async block(playerId: string): Promise<void> {
    const store = this.read();
    if (!store.blocks.some((item) => item.ownerId === this.ownerId && item.targetId === playerId)) {
      store.blocks.push({ ownerId: this.ownerId, targetId: playerId });
    }
    store.requests = store.requests.filter((item) => item.fromId !== playerId || item.toId !== this.ownerId);
    store.friendships = store.friendships.filter((friendship) =>
      !(friendship.players.includes(this.ownerId) && friendship.players.includes(playerId)),
    );
    this.write(store);
  }

  async unblock(playerId: string): Promise<void> {
    const store = this.read();
    store.blocks = store.blocks.filter((item) => item.ownerId !== this.ownerId || item.targetId !== playerId);
    this.write(store);
  }

  subscribe(callback: (snapshot: FriendSnapshot) => void): () => void {
    this.callbacks.add(callback);
    callback(this.snapshot());
    return () => this.callbacks.delete(callback);
  }

  destroy(): void {
    this.unsubscribeBus?.();
    this.bus.destroy();
    this.callbacks.clear();
  }

  private read(): FriendStore {
    return readJson(FRIENDS_KEY, emptyFriends());
  }

  private write(store: FriendStore): void {
    writeJson(FRIENDS_KEY, store);
    this.bus.emit({ scope: "friends", action: "changed", payload: null });
    this.notify();
  }

  private snapshot(): FriendSnapshot {
    const store = this.read();
    const friends: FriendEntry[] = store.friendships
      .filter((friendship) => friendship.players.includes(this.ownerId))
      .map((friendship) => {
        const index = friendship.players[0] === this.ownerId ? 1 : 0;
        return {
          id: friendship.players[index],
          name: friendship.names[index],
          addedAt: friendship.createdAt,
          status: "offline",
          lastSeen: friendship.createdAt,
        };
      });
    return {
      incoming: store.requests.filter((request) => request.toId === this.ownerId),
      outgoing: store.requests.filter((request) => request.fromId === this.ownerId),
      friends,
      blockedIds: store.blocks.filter((block) => block.ownerId === this.ownerId).map((block) => block.targetId),
    };
  }

  private notify(): void {
    const snapshot = this.snapshot();
    this.callbacks.forEach((callback) => callback(snapshot));
  }
}

type ChallengeStore = { challenges: Challenge[] };
const emptyChallenges = (): ChallengeStore => ({ challenges: [] });

export class LocalMockMatchBridge implements MatchBridge {
  private readonly bus: LocalBus;
  private callbacks = new Set<(payload: MatchBridgePayload) => void>();
  private unsubscribeBus: (() => void) | null = null;

  constructor(ownerId: string) {
    this.bus = new LocalBus(ownerId);
    this.unsubscribeBus = this.bus.on((message) => {
      if (message.scope !== "match" || message.action !== "ready") return;
      this.notify(message.payload as MatchBridgePayload);
    });
  }

  async createMatch(challenge: Challenge): Promise<MatchBridgePayload> {
    const payload: MatchBridgePayload = {
      challengeId: challenge.id,
      roomId: randomId("mock-room"),
      seed: Math.floor(Math.random() * 2_147_483_647),
      players: [challenge.fromId, challenge.toId],
    };
    this.bus.emit({ scope: "match", action: "ready", payload });
    this.notify(payload);
    return payload;
  }

  subscribe(callback: (payload: MatchBridgePayload) => void): () => void {
    this.callbacks.add(callback);
    return () => this.callbacks.delete(callback);
  }

  destroy(): void {
    this.unsubscribeBus?.();
    this.bus.destroy();
    this.callbacks.clear();
  }

  private notify(payload: MatchBridgePayload): void {
    this.callbacks.forEach((callback) => callback(payload));
  }
}

export class LocalMockChallengeService implements ChallengeService {
  private readonly bus: LocalBus;
  private callbacks = new Set<(snapshot: ChallengeSnapshot) => void>();
  private unsubscribeBus: (() => void) | null = null;
  private cleanupTimer: number | null = null;

  constructor(
    private readonly ownerId: string,
    private readonly ownerName: string,
    private readonly matchBridge: MatchBridge,
  ) {
    this.bus = new LocalBus(ownerId);
    this.unsubscribeBus = this.bus.on((message) => {
      if (message.scope === "challenges") this.notify();
    });
    this.cleanupTimer = window.setInterval(() => this.expireStale(), 1_000);
  }

  async sendChallenge(
    target: Pick<LobbyPlayer, "id" | "name">,
    options: Pick<Challenge, "deckName" | "matchType" | "turnTimer">,
  ): Promise<void> {
    if (target.id === this.ownerId) throw new Error("You cannot challenge yourself.");
    const store = this.read();
    this.expireStore(store);
    if (store.challenges.some((challenge) =>
      challenge.status === "pending" &&
      challenge.fromId === this.ownerId &&
      challenge.toId === target.id,
    )) throw new Error("Challenge already sent.");
    store.challenges.push({
      id: randomId("challenge"),
      fromId: this.ownerId,
      fromName: this.ownerName,
      toId: target.id,
      toName: target.name,
      ...options,
      status: "pending",
      createdAt: now(),
      expiresAt: now() + 60_000,
    });
    this.write(store);
  }

  async acceptChallenge(challengeId: string): Promise<MatchBridgePayload> {
    const store = this.read();
    this.expireStore(store);
    const challenge = store.challenges.find((item) => item.id === challengeId && item.toId === this.ownerId);
    if (!challenge || challenge.status !== "pending") throw new Error("Challenge is no longer available.");
    const bridge = await this.matchBridge.createMatch(challenge);
    challenge.status = "accepted";
    challenge.roomId = bridge.roomId;
    challenge.seed = bridge.seed;
    this.write(store);
    return bridge;
  }

  async declineChallenge(challengeId: string): Promise<void> {
    this.updateStatus(challengeId, "declined", "toId");
  }

  async cancelChallenge(challengeId: string): Promise<void> {
    this.updateStatus(challengeId, "cancelled", "fromId");
  }

  subscribe(callback: (snapshot: ChallengeSnapshot) => void): () => void {
    this.callbacks.add(callback);
    callback(this.snapshot());
    return () => this.callbacks.delete(callback);
  }

  destroy(): void {
    if (this.cleanupTimer !== null) window.clearInterval(this.cleanupTimer);
    this.unsubscribeBus?.();
    this.bus.destroy();
    this.callbacks.clear();
  }

  private updateStatus(id: string, status: Challenge["status"], ownerField: "fromId" | "toId"): void {
    const store = this.read();
    const challenge = store.challenges.find((item) => item.id === id && item[ownerField] === this.ownerId);
    if (!challenge || challenge.status !== "pending") throw new Error("Challenge is no longer available.");
    challenge.status = status;
    this.write(store);
  }

  private read(): ChallengeStore {
    return readJson(CHALLENGES_KEY, emptyChallenges());
  }

  private write(store: ChallengeStore): void {
    writeJson(CHALLENGES_KEY, store);
    this.bus.emit({ scope: "challenges", action: "changed", payload: null });
    this.notify();
  }

  private expireStale(): void {
    const store = this.read();
    if (this.expireStore(store)) this.write(store);
  }

  private expireStore(store: ChallengeStore): boolean {
    let changed = false;
    for (const challenge of store.challenges) {
      if (challenge.status === "pending" && challenge.expiresAt <= now()) {
        challenge.status = "expired";
        changed = true;
      }
    }
    return changed;
  }

  private snapshot(): ChallengeSnapshot {
    const store = this.read();
    this.expireStore(store);
    return {
      incoming: store.challenges.filter((challenge) => challenge.toId === this.ownerId && challenge.status === "pending"),
      outgoing: store.challenges.filter((challenge) => challenge.fromId === this.ownerId && challenge.status === "pending"),
    };
  }

  private notify(): void {
    const snapshot = this.snapshot();
    this.callbacks.forEach((callback) => callback(snapshot));
  }
}

export function createLocalSocialServices(ownerId: string, ownerName: string): SocialServices {
  const matchBridge = new LocalMockMatchBridge(ownerId);
  const presence = new LocalMockPresenceService(ownerId);
  const friends = new LocalMockFriendService(ownerId, ownerName);
  const challenges = new LocalMockChallengeService(ownerId, ownerName, matchBridge);
  return {
    presence,
    friends,
    challenges,
    matchBridge,
    destroy: () => {
      void presence.disconnect();
      friends.destroy();
      challenges.destroy();
      matchBridge.destroy();
    },
  };
}

export const idleDirection = (x: number, y: number, direction: FacingDirection): PositionUpdate => ({
  x,
  y,
  direction,
  animation: "idle",
  timestamp: now(),
});

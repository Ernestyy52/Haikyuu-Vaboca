/* eslint-disable @typescript-eslint/no-unused-vars -- typed provision-only adapter methods are intentionally inert. */
import type {
  Challenge, ChallengeService, ChallengeSnapshot, FriendService, FriendSnapshot,
  LobbyPlayer, MatchBridge, MatchBridgePayload, PlayerStatus, PositionUpdate, PresenceService,
} from "./types";

export type SupabasePublicConfig = {
  url: string;
  publishableKey: string;
};

function publicValue(name: "VITE_SUPABASE_URL" | "VITE_SUPABASE_PUBLISHABLE_KEY"): string {
  if (typeof process === "undefined") return "";
  return process.env?.[name] || "";
}

export const supabasePublicConfig: SupabasePublicConfig = {
  url: publicValue("VITE_SUPABASE_URL"),
  publishableKey: publicValue("VITE_SUPABASE_PUBLISHABLE_KEY"),
};

export const isSupabaseConfigured = Boolean(
  supabasePublicConfig.url && supabasePublicConfig.publishableKey,
);

/**
 * This client boundary intentionally has no SDK dependency.  Wire an authenticated
 * Supabase browser client here only after URL, publishable key, RLS migration, and
 * server-authoritative match commands have all been provisioned.
 */
export type SupabaseBrowserClient = {
  channel(name: string): unknown;
  from(table: string): unknown;
};

function unavailable(): never {
  throw new Error(
    "Supabase multiplayer is not configured. Use Local Mock or provide VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY after applying migrations.",
  );
}

export class SupabasePresenceService implements PresenceService {
  constructor(readonly client: SupabaseBrowserClient) {}
  async connect(_player: LobbyPlayer): Promise<void> { unavailable(); }
  async disconnect(): Promise<void> { unavailable(); }
  updatePosition(_update: PositionUpdate): void { unavailable(); }
  updateStatus(_status: PlayerStatus): void { unavailable(); }
  subscribe(_callback: (players: LobbyPlayer[]) => void): () => void { unavailable(); }
}

export class SupabaseFriendService implements FriendService {
  constructor(readonly client: SupabaseBrowserClient) {}
  async sendFriendRequest(_target: Pick<LobbyPlayer, "id" | "name">): Promise<void> { unavailable(); }
  async acceptFriendRequest(_requestId: string): Promise<void> { unavailable(); }
  async declineFriendRequest(_requestId: string): Promise<void> { unavailable(); }
  async cancelFriendRequest(_requestId: string): Promise<void> { unavailable(); }
  async removeFriend(_playerId: string): Promise<void> { unavailable(); }
  async block(_playerId: string): Promise<void> { unavailable(); }
  async unblock(_playerId: string): Promise<void> { unavailable(); }
  subscribe(_callback: (snapshot: FriendSnapshot) => void): () => void { unavailable(); }
}

export class SupabaseMatchBridge implements MatchBridge {
  constructor(readonly client: SupabaseBrowserClient) {}
  async createMatch(_challenge: Challenge): Promise<MatchBridgePayload> { unavailable(); }
  subscribe(_callback: (payload: MatchBridgePayload) => void): () => void { unavailable(); }
}

export class SupabaseChallengeService implements ChallengeService {
  constructor(readonly client: SupabaseBrowserClient) {}
  async sendChallenge(
    _target: Pick<LobbyPlayer, "id" | "name">,
    _options: Pick<Challenge, "deckName" | "matchType" | "turnTimer">,
  ): Promise<void> { unavailable(); }
  async acceptChallenge(_challengeId: string): Promise<MatchBridgePayload> { unavailable(); }
  async declineChallenge(_challengeId: string): Promise<void> { unavailable(); }
  async cancelChallenge(_challengeId: string): Promise<void> { unavailable(); }
  subscribe(_callback: (snapshot: ChallengeSnapshot) => void): () => void { unavailable(); }
}

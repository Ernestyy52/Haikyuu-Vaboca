export type PlayerStatus = "online" | "away" | "in_match" | "offline";
export type FacingDirection = "up" | "down" | "left" | "right";
export type AnimationState = "idle" | "walk";

export interface LobbyPlayer {
  id: string;
  name: string;
  x: number;
  y: number;
  direction: FacingDirection;
  animation: AnimationState;
  status: PlayerStatus;
  updatedAt: number;
}

export interface PositionUpdate {
  x: number;
  y: number;
  direction: FacingDirection;
  animation: AnimationState;
  timestamp: number;
}

export interface PresenceService {
  connect(player: LobbyPlayer): Promise<void>;
  disconnect(): Promise<void>;
  updatePosition(update: PositionUpdate): void;
  updateStatus(status: PlayerStatus): void;
  subscribe(callback: (players: LobbyPlayer[]) => void): () => void;
}

export type FriendRequestState = "incoming" | "outgoing";

export interface FriendRequest {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  createdAt: number;
}

export interface FriendEntry {
  id: string;
  name: string;
  addedAt: number;
  status: PlayerStatus;
  lastSeen: number;
}

export interface FriendSnapshot {
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
  friends: FriendEntry[];
  blockedIds: string[];
}

export interface FriendService {
  sendFriendRequest(target: Pick<LobbyPlayer, "id" | "name">): Promise<void>;
  acceptFriendRequest(requestId: string): Promise<void>;
  declineFriendRequest(requestId: string): Promise<void>;
  cancelFriendRequest(requestId: string): Promise<void>;
  removeFriend(playerId: string): Promise<void>;
  block(playerId: string): Promise<void>;
  unblock(playerId: string): Promise<void>;
  subscribe(callback: (snapshot: FriendSnapshot) => void): () => void;
}

export type ChallengeStatus = "pending" | "accepted" | "declined" | "cancelled" | "expired";
export type MatchType = "casual" | "ranked";

export interface Challenge {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  deckName: string;
  matchType: MatchType;
  turnTimer: number;
  status: ChallengeStatus;
  createdAt: number;
  expiresAt: number;
  roomId?: string;
  seed?: number;
}

export interface ChallengeSnapshot {
  incoming: Challenge[];
  outgoing: Challenge[];
}

export interface MatchBridgePayload {
  challengeId: string;
  roomId: string;
  seed: number;
  players: [string, string];
}

export interface MatchBridge {
  createMatch(challenge: Challenge): Promise<MatchBridgePayload>;
  subscribe(callback: (payload: MatchBridgePayload) => void): () => void;
}

export interface ChallengeService {
  sendChallenge(
    target: Pick<LobbyPlayer, "id" | "name">,
    options: Pick<Challenge, "deckName" | "matchType" | "turnTimer">,
  ): Promise<void>;
  acceptChallenge(challengeId: string): Promise<MatchBridgePayload>;
  declineChallenge(challengeId: string): Promise<void>;
  cancelChallenge(challengeId: string): Promise<void>;
  subscribe(callback: (snapshot: ChallengeSnapshot) => void): () => void;
}

export interface SocialServices {
  presence: PresenceService;
  friends: FriendService;
  challenges: ChallengeService;
  matchBridge: MatchBridge;
  destroy(): void;
}

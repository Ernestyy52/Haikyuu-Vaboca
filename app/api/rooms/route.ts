import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  rooms,
  type Room,
  type StoredDeckRecipe,
  type StoredMatchState,
} from "@/db/schema";
import {
  createMatch,
  playCard,
  sanitizeMatchForPlayer,
} from "@/lib/game-engine";

type PlayerKey = "p1" | "p2";
type RoomStatus = Room["status"];
type EngineState = Parameters<typeof sanitizeMatchForPlayer>[0];
type EnginePlayer = Parameters<typeof sanitizeMatchForPlayer>[1];

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 5;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_DECK_SIZE = 80;
const MAX_PLAYER_NAME_LENGTH = 32;

type RequestBody = {
  action?: unknown;
  playerName?: unknown;
  deckIds?: unknown;
  code?: unknown;
  token?: unknown;
  uid?: unknown;
  version?: unknown;
};

type ApiRoomPayload = {
  code: string;
  token: string;
  playerKey: PlayerKey;
  status: RoomStatus;
  version: number;
  match?: Awaited<ReturnType<typeof sanitizeMatchForPlayer>>;
};

class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
  }
}

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function normalizeRoomCode(value: unknown) {
  if (typeof value !== "string") {
    throw new ApiError(400, "invalid_room_code", "Room code is required.");
  }

  const code = value.trim().toUpperCase();
  if (
    code.length !== ROOM_CODE_LENGTH ||
    ![...code].every((character) => ROOM_CODE_ALPHABET.includes(character))
  ) {
    throw new ApiError(400, "invalid_room_code", "Room code must contain 5 valid characters.");
  }

  return code;
}

function normalizePlayerName(value: unknown) {
  if (typeof value !== "string") {
    throw new ApiError(400, "invalid_player_name", "Player name is required.");
  }

  const name = value.trim().replace(/\s+/g, " ");
  if (!name || name.length > MAX_PLAYER_NAME_LENGTH) {
    throw new ApiError(
      400,
      "invalid_player_name",
      `Player name must be 1-${MAX_PLAYER_NAME_LENGTH} characters.`
    );
  }

  return name;
}

function normalizeDeckIds(value: unknown) {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_DECK_SIZE) {
    throw new ApiError(
      400,
      "invalid_deck",
      `deckIds must contain 1-${MAX_DECK_SIZE} card ids.`
    );
  }

  const deckIds = value.map((cardId) => {
    if (
      typeof cardId !== "string" ||
      !/^[a-z0-9_-]{1,64}$/i.test(cardId)
    ) {
      throw new ApiError(400, "invalid_deck", "deckIds contains an invalid card id.");
    }
    return cardId;
  });

  return deckIds;
}

function deckRecipe(cardIds: string[]): StoredDeckRecipe {
  return { cardIds };
}

function storedDeckIds(recipe: StoredDeckRecipe | null) {
  if (!recipe || !Array.isArray(recipe.cardIds)) {
    throw new ApiError(500, "corrupt_room", "Stored deck recipe is invalid.");
  }
  return normalizeDeckIds(recipe.cardIds);
}

function randomRoomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  let code = "";
  for (const byte of bytes) {
    code += ROOM_CODE_ALPHABET[byte & 31];
  }
  return code;
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function tokenHash(token: string) {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function normalizeToken(value: unknown) {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/i.test(value)) {
    throw new ApiError(401, "invalid_token", "A valid room token is required.");
  }
  return value.toLowerCase();
}

function normalizeUid(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^[a-z0-9:_-]{1,128}$/i.test(value)
  ) {
    throw new ApiError(400, "invalid_card_uid", "A valid card uid is required.");
  }
  return value;
}

function normalizeVersion(value: unknown) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 1
  ) {
    throw new ApiError(400, "invalid_version", "A positive integer version is required.");
  }
  return value;
}

async function roomByCode(code: string) {
  const db = getDb();
  const [room] = await db
    .select()
    .from(rooms)
    .where(eq(rooms.code, code))
    .limit(1);
  return room ?? null;
}

async function playerForToken(room: Room, token: string): Promise<PlayerKey> {
  const hash = await tokenHash(token);
  if (hash === room.hostTokenHash) return "p1";
  if (room.guestTokenHash && hash === room.guestTokenHash) return "p2";
  throw new ApiError(401, "invalid_token", "Room token does not belong to this room.");
}

async function responsePayload(
  room: Room,
  token: string,
  playerKey: PlayerKey
): Promise<ApiRoomPayload> {
  const payload: ApiRoomPayload = {
    code: room.code,
    token,
    playerKey,
    status: room.status,
    version: room.version,
  };

  if (room.matchState) {
    payload.match = await sanitizeMatchForPlayer(
      room.matchState as EngineState,
      playerKey as EnginePlayer
    );
  }

  return payload;
}

function matchStatus(state: unknown): RoomStatus {
  if (!state || typeof state !== "object") return "active";
  const match = state as {
    status?: unknown;
    phase?: unknown;
    winner?: unknown;
  };
  if (
    match.status === "finished" ||
    match.phase === "finished" ||
    match.winner === "p1" ||
    match.winner === "p2"
  ) {
    return "finished";
  }
  return "active";
}

function isUniqueRoomCodeError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("UNIQUE constraint failed: rooms.code") ||
    message.includes("rooms.code") && message.toLowerCase().includes("unique")
  );
}

function publicError(error: unknown) {
  if (error instanceof ApiError) {
    return json({ error: error.code, message: error.message }, error.status);
  }

  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("no such table") && message.includes("rooms")) {
    return json(
      {
        error: "database_not_ready",
        message: "The rooms database migration has not been applied.",
      },
      503
    );
  }

  console.error("rooms api error", error);
  return json(
    { error: "internal_error", message: "The room service is temporarily unavailable." },
    500
  );
}

async function readBody(request: Request): Promise<RequestBody> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    throw new ApiError(413, "payload_too_large", "Request body is too large.");
  }

  try {
    return (await request.json()) as RequestBody;
  } catch {
    throw new ApiError(400, "invalid_json", "Request body must be valid JSON.");
  }
}

async function createRoom(body: RequestBody) {
  const playerName = normalizePlayerName(body.playerName);
  const deckIds = normalizeDeckIds(body.deckIds);
  const token = randomToken();
  const hostTokenHash = await tokenHash(token);
  const db = getDb();

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = randomRoomCode();
    try {
      const [room] = await db
        .insert(rooms)
        .values({
          code,
          status: "waiting",
          hostName: playerName,
          hostTokenHash,
          hostDeck: deckRecipe(deckIds),
          version: 1,
        })
        .returning();

      return json(await responsePayload(room, token, "p1"), 201);
    } catch (error) {
      if (isUniqueRoomCodeError(error)) continue;
      throw error;
    }
  }

  throw new ApiError(503, "room_code_exhausted", "Could not allocate a room code.");
}

async function joinRoom(body: RequestBody) {
  const code = normalizeRoomCode(body.code);
  const playerName = normalizePlayerName(body.playerName);
  const guestDeckIds = normalizeDeckIds(body.deckIds);
  const room = await roomByCode(code);
  if (!room) {
    throw new ApiError(404, "room_not_found", "Room was not found.");
  }
  if (room.status !== "waiting" || room.guestTokenHash) {
    throw new ApiError(409, "room_unavailable", "Room is no longer available.");
  }

  const hostDeckIds = storedDeckIds(room.hostDeck);
  const token = randomToken();
  const guestTokenHash = await tokenHash(token);

  let matchState: ReturnType<typeof createMatch>;
  try {
    const options = {
      p1Name: room.hostName,
      p2Name: playerName,
    } as Parameters<typeof createMatch>[2];
    matchState = createMatch(hostDeckIds, guestDeckIds, options);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Deck cannot start a match.";
    throw new ApiError(422, "invalid_deck", message);
  }

  const nextVersion = room.version + 1;
  const db = getDb();
  const [updated] = await db
    .update(rooms)
    .set({
      status: "active",
      guestName: playerName,
      guestTokenHash,
      guestDeck: deckRecipe(guestDeckIds),
      matchState: matchState as unknown as StoredMatchState,
      version: nextVersion,
      updatedAt: sql`CURRENT_TIMESTAMP`,
    })
    .where(
      and(
        eq(rooms.id, room.id),
        eq(rooms.version, room.version),
        eq(rooms.status, "waiting"),
        isNull(rooms.guestTokenHash)
      )
    )
    .returning();

  if (!updated) {
    throw new ApiError(409, "room_conflict", "Another player joined this room first.");
  }

  return json(await responsePayload(updated, token, "p2"));
}

async function conflictPayload(room: Room, token: string, playerKey: PlayerKey) {
  return json(
    {
      ...(await responsePayload(room, token, playerKey)),
      error: "version_conflict",
      message: "Room state changed. Continue from the returned version.",
    },
    409
  );
}

async function playRoom(body: RequestBody) {
  const code = normalizeRoomCode(body.code);
  const token = normalizeToken(body.token);
  const uid = normalizeUid(body.uid);
  const expectedVersion = normalizeVersion(body.version);
  const room = await roomByCode(code);
  if (!room) {
    throw new ApiError(404, "room_not_found", "Room was not found.");
  }

  const playerKey = await playerForToken(room, token);
  if (expectedVersion !== room.version) {
    return conflictPayload(room, token, playerKey);
  }
  if (room.status !== "active" || !room.matchState) {
    throw new ApiError(409, "room_not_active", "Room does not have an active match.");
  }

  let nextMatch: ReturnType<typeof playCard>;
  try {
    nextMatch = playCard(
      room.matchState as Parameters<typeof playCard>[0],
      playerKey as Parameters<typeof playCard>[1],
      uid
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Card cannot be played.";
    throw new ApiError(422, "invalid_move", message);
  }

  const nextVersion = room.version + 1;
  const nextStatus = matchStatus(nextMatch);
  const db = getDb();
  const [updated] = await db
    .update(rooms)
    .set({
      status: nextStatus,
      matchState: nextMatch as unknown as StoredMatchState,
      version: nextVersion,
      updatedAt: sql`CURRENT_TIMESTAMP`,
    })
    .where(
      and(
        eq(rooms.id, room.id),
        eq(rooms.version, expectedVersion),
        eq(rooms.status, "active")
      )
    )
    .returning();

  if (!updated) {
    const latest = await roomByCode(code);
    if (!latest) {
      throw new ApiError(404, "room_not_found", "Room was removed.");
    }
    return conflictPayload(latest, token, playerKey);
  }

  return json(await responsePayload(updated, token, playerKey));
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const code = normalizeRoomCode(url.searchParams.get("code"));
    const token = normalizeToken(url.searchParams.get("token"));
    const room = await roomByCode(code);
    if (!room) {
      throw new ApiError(404, "room_not_found", "Room was not found.");
    }

    const playerKey = await playerForToken(room, token);
    return json(await responsePayload(room, token, playerKey));
  } catch (error) {
    return publicError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readBody(request);
    if (body.action === "create") return await createRoom(body);
    if (body.action === "join") return await joinRoom(body);
    if (body.action === "play") return await playRoom(body);
    throw new ApiError(400, "invalid_action", "action must be create, join, or play.");
  } catch (error) {
    return publicError(error);
  }
}

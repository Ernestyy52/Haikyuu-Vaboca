export const LOBBY_MAP = {
  width: 1200,
  height: 760,
  spawn: { x: 600, y: 570 },
  collisionRects: [
    { x: 440, y: 116, width: 320, height: 70 },
    { x: 160, y: 312, width: 170, height: 90 },
    { x: 870, y: 312, width: 170, height: 90 },
    { x: 504, y: 670, width: 192, height: 48 },
  ],
} as const;

/** Asset mapping is intentionally centralized: no sprite asset is required yet. */
export const LOBBY_ASSET_MAP = {
  mapTexture: null,
  playerSprite: null,
  fallbackAvatar: "css-jersey",
} as const;

const PLAYER_RADIUS = 24;

export function canWalkTo(x: number, y: number): boolean {
  if (
    x < PLAYER_RADIUS || y < PLAYER_RADIUS ||
    x > LOBBY_MAP.width - PLAYER_RADIUS ||
    y > LOBBY_MAP.height - PLAYER_RADIUS
  ) return false;
  return !LOBBY_MAP.collisionRects.some((rect) =>
    x + PLAYER_RADIUS > rect.x &&
    x - PLAYER_RADIUS < rect.x + rect.width &&
    y + PLAYER_RADIUS > rect.y &&
    y - PLAYER_RADIUS < rect.y + rect.height,
  );
}

export function cameraFor(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
) {
  return {
    x: Math.max(0, Math.min(LOBBY_MAP.width - viewportWidth, x - viewportWidth / 2)),
    y: Math.max(0, Math.min(LOBBY_MAP.height - viewportHeight, y - viewportHeight / 2)),
  };
}

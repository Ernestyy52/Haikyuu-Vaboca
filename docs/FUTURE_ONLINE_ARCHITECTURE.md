# FUTURE_ONLINE_ARCHITECTURE — post-v1 (design only)

> **Status: not implemented and not scheduled for v1.** This document is a plan.
> No Social Lobby, presence, friends, challenges, or PvP exists in the shipped
> game, and none may be added under the v1 release. Online controls stay hidden
> or labelled "Online mode — coming later". Do not merge Draft PR #1, add a
> SocialLobby route, add Supabase/any credentials, or enable realtime networking
> as part of v1.

## 1. Constraint: GitHub Pages is client hosting only

GitHub Pages serves **static files** — no server runtime, sockets, database, or
secrets. Every online feature below therefore requires an **external
authoritative backend**. The Pages build remains the client; online mode becomes
a runtime capability that talks to that backend over HTTPS/WebSocket. The v1
compile-time flag (`__ONLINE_ENABLED__`) is the seam: an online-enabled client
build would point at the backend base URL from config, never from Pages itself.

Because Pages can't hold secrets, the client must only ever hold **short-lived,
per-user tokens** issued by the backend — never service keys.

## 2. Authority model (non-negotiable)

The server is authoritative for anything that affects fairness or another player:
match state, movement/collision resolution, and identity. The client predicts and
renders; the server validates and reconciles. The v1 engine already supports this
cleanly:

- `getLegalCommands` / `applyCommand` are pure and deterministic (seeded RNG).
- `sanitizeMatchForPlayer` already hides opponent hand/deck/set cards and the RNG
  seed — the exact per-viewer projection an authoritative server must send.

So the **match engine is reused as-is on the server**; only transport, storage,
and session management are new.

## 3. Building blocks

### Identity / profile / deck ownership
- Accountless start (device-scoped guest id) upgradable to a real account (OAuth/email).
- Server owns the canonical profile, owned decks, and cosmetic/avatar state; the
  client cache is advisory. Deck legality is re-validated server-side with
  `validateDeck` (and `{ verified }` for ranked).

### Realtime presence
- Presence service tracks online/away/in-match per user and per zone.
- Heartbeats over WebSocket; TTL-expired sessions drop to offline.
- Presence is **soft state** — never trust it for authority, only for UI.

### Map zones (8-bit lobby)
- The world is partitioned into **zones**; a player subscribes only to their
  current zone's presence + movement stream (interest management) to bound fan-out.
- Zone handoff is a server-mediated subscribe/unsubscribe.

### 8-bit avatar state
- Minimal per-avatar state: position, facing, animation, cosmetic id, status.
- Server-owned; clients send **intents** (move toward X), not absolute positions.

### Movement snapshots + interpolation
- Server ticks (e.g. 10–20 Hz), emits position **snapshots** per zone.
- Clients **interpolate** between snapshots (render ~100 ms in the past) and may
  **predict** their own avatar, reconciling on the next authoritative snapshot.
- Send deltas + periodic keyframes; quantize coordinates to cut bandwidth.

### Collision authority
- Collision and walkability resolved **server-side** against the zone map.
- Client-side collision is cosmetic prediction only; the server can correct.

### Nearby interaction
- Server computes proximity within a zone and exposes "interactable" targets
  (emote, greet, challenge). Interactions are server-validated events.

### Friend / challenge lifecycle
- Friend: request → pending → accepted/blocked, all server-side with rate limits.
- Challenge: invite → accept → **authoritative match room** created → both clients
  join. Invites expire; only one active challenge per pair.

### Authoritative match room
- A room is a server-owned instance holding the **canonical `MatchState`**.
- Clients send `GameCommand`s; the server runs `applyCommand`, bumps a version,
  and pushes each player their `sanitizeMatchForPlayer` projection.
- Optimistic-concurrency by version (the v1 D1 API already does this) prevents
  double-apply and races.

### Reconnect / resume
- Rooms persist; on reconnect the client re-fetches the sanitized state at the
  current version and resubscribes. Idempotent commands keyed by (version, player).
- A disconnect grace timer with an optional server-side auto-forfeit policy
  (surfaced honestly, never a silent loss).

### Anti-cheat
- Server is the only authority: reject illegal commands (already enforced by the
  engine), never trust client-reported outcomes, and never send hidden info the
  viewer shouldn't have (sanitizer guarantees this).
- Rate-limit commands; detect impossible input cadence; seed the RNG server-side
  so clients cannot predict/deck-stack.

### Moderation / rate limits
- Per-endpoint and per-connection rate limits; report/block flows; name filtering;
  audit log of matches for dispute resolution.

## 4. Migration path from the current D1 room API

The v1 repo already contains a working authoritative room API
(`app/api/rooms/route.ts` on Cloudflare D1) that:
- creates/joins rooms, applies commands via the shared engine, versions state,
  and returns `sanitizeMatchForPlayer` projections.

This is the **seed of the match-room service**. Migration:
1. Keep the engine + sanitizer as the shared core (already isomorphic).
2. Replace HTTP polling with a **WebSocket** push channel (presence, snapshots,
   room deltas) while keeping the versioned command/apply contract.
3. Move room storage from a single D1 table to a room service with in-memory hot
   state + durable snapshots (e.g. Durable Objects / a stateful room process),
   because realtime rooms need low-latency, single-writer state.
4. Add the identity, presence, and world/zone services (new — not in v1).

### Reusable from Draft PR #1 (reference only — do NOT merge wholesale)
- The command normalization/validation shape and versioned optimistic-concurrency
  update pattern in the rooms route.
- The sanitize-per-viewer contract.
- Any proven **core-game fixes** (ported individually with tests, as in v1).

### Must be rewritten / built new
- Transport (polling → WebSocket), presence, zones, avatar/movement, collision,
  friends/challenges, moderation, anti-cheat, account identity.
- Room storage/lifecycle for realtime single-writer state.
- Anything in Draft PR #1's `SocialLobby.tsx` / `social/**` / `supabase/**` —
  treat as throwaway reference, not a foundation.

## 5. Phased backend choices & cost tradeoffs

| Phase | Scope | Backend option | Tradeoff |
|---|---|---|---|
| O1 | Async challenge matches (turn-based, no lobby) | Cloudflare Workers + **Durable Objects** per room; reuse D1 for profiles | Lowest new surface; reuses v1 code; DO gives single-writer room state. Vendor-specific. |
| O2 | Presence + friends/challenges | Workers + DO + KV/D1; WebSocket via DO | Adds identity + social; still serverless, pay-per-use. Realtime fan-out modest. |
| O3 | 8-bit lobby (zones, movement) | Dedicated stateful service (DO per zone, or a small Node/Elixir fleet) | Highest cost/complexity; needs tick loop + interest management. Consider managed realtime (e.g. a game-networking service) vs self-hosted. |

Guiding principles:
- **Reuse the deterministic engine + sanitizer** everywhere; never fork rules.
- Start turn-based (cheap, matches v1 exactly), add realtime only when justified.
- Keep the client a **thin, predictive** view; authority stays server-side.
- Cost scales with connections × tick rate × zone density — bound it with interest
  management before scaling hardware.

## 6. Out of scope for v1 (reminder)

No implementation, routes, credentials, or networking ship for any of the above
until after v1 is released and a backend is explicitly chosen.

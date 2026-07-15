# Multiplayer security notes

## Trust boundary

The current local lobby is a clearly labelled mock. Its browser storage is intentionally not secure and must never be treated as a ranking, account, or authoritative match source.

For production, the client is allowed to render state and request an action. It is not allowed to decide card legality, opponent state, turn ownership, score, match seed, or result.

## Database/RLS

The migration enables RLS on every multiplayer table. Profiles/decks are scoped to the owner; friendship/challenge reads are scoped to a participant; room/results reads are scoped to a room participant. There are deliberately no browser write policies for room state, seats, or results.

Use an RPC or Edge Function for state-changing friend acceptance and challenge acceptance as well. Validate every status transition there, and insert symmetrical friendship rows only in one transaction.

## Secrets

VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY may be public browser configuration. A Supabase service-role key, database password, webhook signing secret, and JWT signing material must remain server-side. .env is ignored; .env.example has blanks only.

## Abuse controls

- Rate-limit presence writes, friend requests, and challenges per authenticated user.
- Expire and clean up pending presence/challenge data.
- Enforce display-name length and normalize or escape every user-provided label.
- Log room command rejects without logging secrets or full private deck data.
- Add block/report paths and moderator review before public launch.
- Treat reconnect as a server-side state snapshot problem, not a client replay.

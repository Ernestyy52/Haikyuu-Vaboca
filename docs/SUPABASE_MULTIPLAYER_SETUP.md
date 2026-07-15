# Supabase multiplayer setup

The released GitHub Pages build starts in **Local Mock** mode. It uses BroadcastChannel and local storage only; no account, network request, or secret is required.

## When credentials are available

1. Create a Supabase project and apply supabase/migrations/0001_multiplayer_social.sql.
2. Turn on email/OAuth sign-in and create a profiles row for every authenticated user.
3. Copy .env.example to a non-committed local .env file.
4. Set only the project URL and browser publishable/anon key. Never put the service-role key in Vite variables, source files, GitHub Pages, or browser requests.
5. Implement the classes in lib/social/supabase.ts with the Supabase browser SDK; they deliberately fail closed until this provisioning step is complete.
6. Put challenge acceptance, room creation, command validation, timers, result recording, and reconciliation in authenticated RPCs or an Edge Function. The browser may subscribe to presence/realtime but must not be authoritative for battle state.

## Required server checks

- Authenticated caller is the request/challenge participant.
- A deck belongs to its owner, has exactly 40 cards, and has no more than 8 Events.
- The challenger is not blocked, challenge is pending, and expiry has not passed.
- A room admits exactly two different player IDs.
- Each command checks room membership, active turn, rules legality, and state_version before atomically advancing state.
- Seeds are created server-side and persisted with the room.

## Staged rollout

Start with profile + friends, then presence/realtime, then challenges and room creation. Keep PvP battle behind a feature flag until authoritative command handling and reconnect reconciliation have automated tests.

## GitHub Pages note

Pages is static hosting. It can use Supabase directly with the public project URL/key after RLS is applied; secret server work belongs in Supabase Edge Functions or a separate Worker/API, never in the Pages artifact.

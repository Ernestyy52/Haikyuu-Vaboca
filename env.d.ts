/// <reference types="vite/client" />

// Compile-time capability flag. Replaced by a literal boolean via Vite `define`
// in each build config: `true` for the Cloudflare/worker build (online rooms
// enabled), `false` for the static GitHub Pages build (online stripped out).
declare const __ONLINE_ENABLED__: boolean;

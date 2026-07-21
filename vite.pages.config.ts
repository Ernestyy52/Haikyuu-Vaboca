import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Static GitHub Pages build. Renders the existing client app (`app/page.tsx`)
// as a plain SPA with no server runtime, no worker, and no /api dependency.
//
// The base path is the single source of truth for the deployment subpath and is
// exposed to app code as `import.meta.env.BASE_URL` (see app/asset-url.ts).
// Override for local root serving with `PAGES_BASE=/ npm run build:pages`.
const BASE = process.env.PAGES_BASE ?? "/Haikyuu-Vaboca/";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  base: BASE,
  root,
  publicDir: "public",
  define: {
    // Compile-time capability flag: online rooms are stripped from the static
    // build. `if (__ONLINE_ENABLED__)` branches (and the /api/rooms fetches
    // inside them) are dead-code-eliminated.
    __ONLINE_ENABLED__: "false",
  },
  resolve: {
    alias: { "@": root.replace(/\/$/, "") },
  },
  build: {
    outDir: "dist-pages",
    emptyOutDir: true,
    sourcemap: false,
    target: "es2019",
  },
  plugins: [react()],
});

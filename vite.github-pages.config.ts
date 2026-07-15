import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const pagesBase = "/Haikyuu-Vaboca/";

export default defineConfig({
  base: pagesBase,
  root: "github-pages",
  publicDir: "../public",
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  define: {
    "process.env.NEXT_PUBLIC_BASE_PATH": JSON.stringify("/Haikyuu-Vaboca"),
  },
  build: {
    outDir: "../dist/pages",
    emptyOutDir: true,
  },
});

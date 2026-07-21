// Static GitHub Pages SPA entry. Mounts the existing client app (`app/page.tsx`)
// into a plain React root — no Next server runtime, no worker. Reuses all game
// components, engine, and styles unchanged.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import Home from "@/app/page";
import "@/app/globals.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root container #root was not found in index.html");
}

createRoot(container).render(
  <StrictMode>
    <Home />
  </StrictMode>
);

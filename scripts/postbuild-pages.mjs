// Post-processing for the static GitHub Pages artifact.
// - Adds `.nojekyll` so Pages serves Vite's hashed asset paths verbatim.
// - Copies index.html to 404.html so any deep-link refresh resolves to the SPA
//   shell instead of a GitHub 404.
import { copyFile, writeFile } from "node:fs/promises";

const outDir = new URL("../dist-pages/", import.meta.url);

await writeFile(new URL(".nojekyll", outDir), "");
await copyFile(new URL("index.html", outDir), new URL("404.html", outDir));

console.log("postbuild-pages: wrote .nojekyll and 404.html");

import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

test("GitHub Pages build uses a repository base path and emits static HTML", async () => {
  const [config, entry, html] = await Promise.all([
    readFile(new URL("../vite.github-pages.config.ts", import.meta.url), "utf8"),
    readFile(new URL("../github-pages/index.html", import.meta.url), "utf8"),
    readFile(new URL("../dist/pages/index.html", import.meta.url), "utf8"),
  ]);
  assert.match(config, /Haikyuu-Vaboca/);
  assert.match(config, /base: pagesBase/);
  assert.match(entry, /main\.tsx/);
  assert.match(html, /Haikyuu-Vaboca/);
  await access(new URL("../dist/pages/cards/vobaco/", import.meta.url));
});

test("PWA paths remain relative to the deployed repository", async () => {
  const [manifestSource, serviceWorker] = await Promise.all([
    readFile(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"),
    readFile(new URL("../public/sw.js", import.meta.url), "utf8"),
  ]);
  const manifest = JSON.parse(manifestSource);
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.ok(manifest.shortcuts.every((shortcut) => shortcut.url.startsWith("./")));
  assert.match(serviceWorker, /self\.registration\.scope/);
  assert.match(serviceWorker, /scopePath/);
});

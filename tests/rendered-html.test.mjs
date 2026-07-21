import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("production build and mobile app metadata are present", async () => {
  const [layout, manifestSource, serviceWorker] = await Promise.all([
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"),
    readFile(new URL("../public/sw.js", import.meta.url), "utf8"),
    access(new URL("../dist/server/index.js", import.meta.url)),
  ]);
  const manifest = JSON.parse(manifestSource);

  assert.match(layout, /<html lang="th">/);
  assert.match(layout, /HAIKYU CARD ARENA/);
  assert.match(layout, /manifest:\s*"\/manifest\.webmanifest"/);
  assert.equal(manifest.display, "standalone");
  // Subpath-safe: relative start_url/scope resolve correctly under both the
  // "/" worker build and the "/Haikyuu-Vaboca/" GitHub Pages project subpath.
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.match(serviceWorker, /haikyu-card-arena-v\d+/);
  // Service worker must resolve its shell relative to its own scope, not "/".
  assert.match(serviceWorker, /new URL\("\.\/", self\.location\)/);
});

test("catalog build contains every audited Vobaca image and no starter preview", async () => {
  const [cardsSource, imageFiles, appSource, analysisSource] = await Promise.all([
    readFile(new URL("../app/data/cards.json", import.meta.url), "utf8"),
    readdir(new URL("../public/cards/vobaco/", import.meta.url)),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../analysis/card-catalog-report.json", import.meta.url), "utf8"),
  ]);
  const cards = JSON.parse(cardsSource);
  const report = JSON.parse(analysisSource);
  const images = imageFiles.filter((file) => file.endsWith(".webp"));

  assert.equal(cards.length, 385);
  assert.equal(images.length, 385);
  assert.equal(new Set(cards.map((card) => card.id)).size, 385);
  assert.equal(report.matchAudit.unmatched, 0);
  assert.equal(report.translationAudit.failed, 0);
  assert.match(appSource, /chooseAiCommand/);
  assert.match(appSource, /action:\s*"command"/);
  assert.ok(cards.every((card) => card.file.startsWith("/cards/vobaco/")));
  assert.ok(images.every((file) => file.includes("__")));

  await assert.rejects(access(new URL("../app/_sites-preview/", import.meta.url)));
  await access(root);
});

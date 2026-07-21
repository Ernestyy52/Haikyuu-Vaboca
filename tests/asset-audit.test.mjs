// Asset + security audit: every card image referenced by the catalog must exist
// on disk (case-exact), stay within the runtime size budget, and have no orphan
// or duplicate files. Also guards against unsafe HTML injection in the UI.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile, readdir, stat } from "node:fs/promises";

const cardsUrl = new URL("../app/data/cards.json", import.meta.url);
const cardsDirUrl = new URL("../public/cards/vobaco/", import.meta.url);
const MAX_IMAGE_BYTES = 500 * 1024;

test("every card.file resolves to an existing image, case-exact", async () => {
  const cards = JSON.parse(await readFile(cardsUrl, "utf8"));
  const onDisk = new Set(await readdir(cardsDirUrl));
  for (const card of cards) {
    assert.ok(card.file.startsWith("/cards/vobaco/"), `unexpected path ${card.file}`);
    const name = card.file.slice("/cards/vobaco/".length);
    assert.ok(onDisk.has(name), `missing (or wrong-case) image for ${card.cardNo}: ${name}`);
  }
});

test("no orphan images and no duplicate basenames", async () => {
  const cards = JSON.parse(await readFile(cardsUrl, "utf8"));
  const referenced = new Set(cards.map((c) => c.file.slice("/cards/vobaco/".length)));
  const files = (await readdir(cardsDirUrl)).filter((f) => f.endsWith(".webp"));
  assert.equal(new Set(files).size, files.length, "duplicate basenames on disk");
  for (const file of files) {
    assert.ok(referenced.has(file), `orphan image not referenced by any card: ${file}`);
  }
  assert.equal(files.length, referenced.size);
});

test("every runtime image stays within the size budget", async () => {
  const files = (await readdir(cardsDirUrl)).filter((f) => f.endsWith(".webp"));
  for (const file of files) {
    const info = await stat(new URL(file, cardsDirUrl));
    assert.ok(info.size <= MAX_IMAGE_BYTES, `${file} is ${info.size} bytes (> ${MAX_IMAGE_BYTES})`);
  }
});

test("no unsafe HTML injection in components", async () => {
  const dir = new URL("../app/components/", import.meta.url);
  for (const file of await readdir(dir)) {
    if (!file.endsWith(".tsx")) continue;
    const source = await readFile(new URL(file, dir), "utf8");
    assert.ok(!source.includes("dangerouslySetInnerHTML"), `${file} uses dangerouslySetInnerHTML`);
  }
});

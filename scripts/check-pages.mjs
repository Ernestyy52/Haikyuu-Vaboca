// Automated static contract checks for the GitHub Pages artifact (dist-pages).
// Enforces docs/STATIC_RUNTIME_CONTRACT.md. Exits non-zero on any violation.
import { access, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const outDir = new URL("../dist-pages/", import.meta.url);
const outPath = fileURLToPath(outDir);
const BASE = process.env.PAGES_BASE ?? "/Haikyuu-Vaboca/";

const failures = [];
const ok = [];
const check = (label, condition) => (condition ? ok : failures).push(label);

async function exists(url) {
  try {
    await access(url);
    return true;
  } catch {
    return false;
  }
}

// Recursively read every JS/CSS/HTML file so we can scan bundled runtime output.
async function collect(dir, exts) {
  const out = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await collect(full, exts)));
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

if (!(await exists(outDir))) {
  console.error(
    "check-pages: dist-pages/ not found. Run `npm run build:pages` first."
  );
  process.exit(1);
}

// 1) index.html references the base path and mounts the SPA root.
const indexHtml = await readFile(new URL("index.html", outDir), "utf8");
check(`index.html uses base path ${BASE}`, indexHtml.includes(`="${BASE}assets/`));
check("index.html has #root mount", indexHtml.includes('id="root"'));
check(
  "index.html manifest link is relative",
  /<link[^>]+rel="manifest"[^>]+href="(?!\/)/.test(indexHtml) ||
    indexHtml.includes(`href="${BASE}manifest`)
);

// 2) SPA fallback + Pages hygiene files.
check("404.html fallback exists", await exists(new URL("404.html", outDir)));
check(".nojekyll exists", await exists(new URL(".nojekyll", outDir)));
check("manifest.webmanifest exists", await exists(new URL("manifest.webmanifest", outDir)));
check("sw.js exists", await exists(new URL("sw.js", outDir)));
check("card assets present", await exists(new URL("cards/vobaco/", outDir)));

// 3) Scan the runtime bundle (JS/CSS) for forbidden strings.
const runtimeFiles = await collect(outPath, [".js", ".css", ".html"]);
let apiHits = 0;
let localhostHits = 0;
let winPathHits = 0;
for (const file of runtimeFiles) {
  const source = await readFile(file, "utf8");
  if (source.includes("/api/rooms")) apiHits += 1;
  if (/https?:\/\/localhost|127\.0\.0\.1/.test(source)) localhostHits += 1;
  if (/[A-Za-z]:\\\\|\\Users\\|\bC:\\/.test(source)) winPathHits += 1;
}
check("no /api/rooms in static runtime", apiHits === 0);
check("no localhost URLs in runtime", localhostHits === 0);
check("no Windows absolute paths in runtime", winPathHits === 0);

// 4) Service worker cache is versioned.
const sw = await readFile(new URL("sw.js", outDir), "utf8");
check("service worker cache is versioned", /CACHE_NAME\s*=\s*"[^"]*v\d+/.test(sw));

// 5) Emitted assets actually live under BASE/assets and are referenced.
const assetsDir = new URL("assets/", outDir);
check("assets/ directory emitted", await exists(assetsDir));
if (await exists(assetsDir)) {
  const assets = await readdir(assetsDir);
  const jsEntry = assets.find((f) => f.endsWith(".js"));
  check("index.html references an emitted JS bundle", Boolean(jsEntry) && indexHtml.includes(jsEntry));
}

// Report.
for (const label of ok) console.log(`  PASS  ${label}`);
for (const label of failures) console.error(`  FAIL  ${label}`);
console.log(`\ncheck-pages: ${ok.length} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);

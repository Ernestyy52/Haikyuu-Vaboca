// Generates docs/CARD_SUPPORT_MATRIX.json from the catalog + engine
// classification. Run: node scripts/build-support-matrix.mjs
//
// The matrix is the honest, machine-checkable record of which cards are safe in
// Verified Mode and why the rest are not. A test asserts it stays in sync.
import { writeFile } from "node:fs/promises";
import {
  CARD_DEFINITIONS,
  CATALOG_VERSION,
  RULESET_VERSION,
  SUPPORTED_EFFECT_OPS,
  PLANNED_EFFECT_OPS,
  getCardSupport,
  getCardKind,
} from "../lib/game-engine.ts";

function timingsOf(def) {
  return Array.isArray(def.timings) ? def.timings : [];
}

const cards = Object.values(CARD_DEFINITIONS);
const entries = cards
  .map((def) => {
    const support = getCardSupport(def.id);
    return {
      cardId: def.id,
      cardNo: support.cardNo,
      name: def.name,
      kind: getCardKind(def),
      timings: timingsOf(def),
      hasEffectText: support.hasEffectText,
      hasEffectSpec: support.hasEffectSpec,
      verified: support.verified,
      reason: support.reason,
    };
  })
  .sort((a, b) => a.cardNo.localeCompare(b.cardNo) || a.cardId.localeCompare(b.cardId));

const byReason = {};
for (const entry of entries) byReason[entry.reason] = (byReason[entry.reason] ?? 0) + 1;

const verifiedNos = [...new Set(entries.filter((e) => e.verified).map((e) => e.cardNo))].sort();

const matrix = {
  generatedBy: "scripts/build-support-matrix.mjs",
  rulesetVersion: RULESET_VERSION,
  catalogVersion: CATALOG_VERSION,
  supportedOps: [...SUPPORTED_EFFECT_OPS],
  plannedOps: [...PLANNED_EFFECT_OPS],
  summary: {
    totalCards: entries.length,
    verified: entries.filter((e) => e.verified).length,
    unverified: entries.filter((e) => !e.verified).length,
    verifiedCardNos: verifiedNos.length,
    byReason,
  },
  reasonLegend: {
    "vanilla-core-rules": "Pure stats, no ability text or effectSpec — fully correct under core rules.",
    "partial-effect-spec": "Has an effectSpec, but it approximates the official text (drops Guts payment / conditional clauses).",
    "guts-required": "Ability text requires the unmodeled Guts (ガッツ) payment system.",
    "unmodeled-effect-text": "Ability text describes an effect the engine does not yet resolve.",
  },
  cards: entries,
};

const outUrl = new URL("../docs/CARD_SUPPORT_MATRIX.json", import.meta.url);
await writeFile(outUrl, JSON.stringify(matrix, null, 2) + "\n");
console.log(
  `CARD_SUPPORT_MATRIX.json: ${matrix.summary.verified}/${matrix.summary.totalCards} verified`,
  JSON.stringify(byReason),
);

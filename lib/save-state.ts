// Versioned browser-storage schema for profile, deck, settings, and the current
// AI match. Pure (string in / string out) so it is unit-testable; the UI owns
// the actual localStorage I/O. Resume is refused when the saved ruleset/catalog
// or schema no longer matches the running build, so a stale save can never load
// into an incompatible engine.
import {
  CATALOG_VERSION,
  RULESET_VERSION,
  type AiDifficulty,
  type MatchState,
} from "./game-engine.ts";

export const SAVE_SCHEMA_VERSION = 1;

export const STORAGE_KEYS = Object.freeze({
  profile: "haikyu-card-arena-profile-v1",
  deck: "haikyu-card-arena-deck-v2",
  settings: "haikyu-card-arena-settings-v1",
  match: "haikyu-card-arena-match-v1",
});

export interface AppSettings {
  sound: boolean;
  volume: number;
  reducedMotion: boolean;
}

export const DEFAULT_SETTINGS: Readonly<AppSettings> = Object.freeze({
  sound: true,
  volume: 0.7,
  reducedMotion: false,
});

export interface MatchSaveRecord {
  schemaVersion: number;
  rulesetVersion: string;
  catalogVersion: string;
  savedAt: number;
  difficulty: AiDifficulty;
  deckName: string;
  aiName: string;
  aiStyle: string;
  p1DeckIds: string[];
  p2DeckIds: string[];
  match: MatchState;
}

export type MatchSaveInput = Omit<
  MatchSaveRecord,
  "schemaVersion" | "rulesetVersion" | "catalogVersion" | "savedAt"
>;

export type LoadResult =
  | { status: "empty" }
  | { status: "ok"; record: MatchSaveRecord }
  | { status: "incompatible"; reason: string };

export function serializeMatch(input: MatchSaveInput): string {
  const record: MatchSaveRecord = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    rulesetVersion: RULESET_VERSION,
    catalogVersion: CATALOG_VERSION,
    savedAt: Date.now(),
    ...input,
  };
  return JSON.stringify(record);
}

// Forward-migration hook. Each entry upgrades a record from `version` to the
// next. Unknown/older shapes without a migration path are reported incompatible
// rather than loaded blindly.
const MATCH_MIGRATIONS: Record<number, (record: MatchSaveRecord) => MatchSaveRecord> = {
  // 0 -> 1: the first versioned schema; nothing to migrate yet.
};

function migrateMatch(record: MatchSaveRecord): MatchSaveRecord {
  let current = record;
  while (
    typeof current.schemaVersion === "number" &&
    current.schemaVersion < SAVE_SCHEMA_VERSION &&
    MATCH_MIGRATIONS[current.schemaVersion]
  ) {
    current = MATCH_MIGRATIONS[current.schemaVersion](current);
    current.schemaVersion += 1;
  }
  return current;
}

function looksLikeMatch(match: unknown): match is MatchState {
  if (!match || typeof match !== "object") return false;
  const candidate = match as Partial<MatchState>;
  return (
    (candidate.status === "playing" || candidate.status === "finished") &&
    typeof candidate.phase === "string" &&
    Boolean(candidate.players) &&
    typeof candidate.rngState === "number"
  );
}

export function deserializeMatch(raw: string | null | undefined): LoadResult {
  if (!raw) return { status: "empty" };

  let parsed: MatchSaveRecord;
  try {
    parsed = JSON.parse(raw) as MatchSaveRecord;
  } catch {
    return { status: "incompatible", reason: "ไฟล์บันทึกเสียหาย" };
  }

  const migrated = migrateMatch(parsed);
  if (migrated.schemaVersion !== SAVE_SCHEMA_VERSION) {
    return { status: "incompatible", reason: "รูปแบบบันทึกไม่รองรับ" };
  }
  if (
    migrated.rulesetVersion !== RULESET_VERSION ||
    migrated.catalogVersion !== CATALOG_VERSION
  ) {
    return { status: "incompatible", reason: "กติกาหรือชุดการ์ดมีการอัปเดต" };
  }
  if (!looksLikeMatch(migrated.match) || !Array.isArray(migrated.p1DeckIds)) {
    return { status: "incompatible", reason: "ข้อมูลแมตช์ไม่สมบูรณ์" };
  }
  return { status: "ok", record: migrated };
}

export function serializeSettings(settings: AppSettings): string {
  return JSON.stringify({ schemaVersion: SAVE_SCHEMA_VERSION, ...settings });
}

export function deserializeSettings(raw: string | null | undefined): AppSettings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      sound: typeof parsed.sound === "boolean" ? parsed.sound : DEFAULT_SETTINGS.sound,
      volume:
        typeof parsed.volume === "number" && Number.isFinite(parsed.volume)
          ? Math.min(1, Math.max(0, parsed.volume))
          : DEFAULT_SETTINGS.volume,
      reducedMotion:
        typeof parsed.reducedMotion === "boolean"
          ? parsed.reducedMotion
          : DEFAULT_SETTINGS.reducedMotion,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

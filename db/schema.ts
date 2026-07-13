import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export type StoredDeckRecipe = Record<string, unknown>;
export type StoredMatchState = Record<string, unknown>;

export const rooms = sqliteTable(
  "rooms",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    code: text("code").notNull().unique(),
    status: text("status", {
      enum: ["waiting", "active", "finished"],
    })
      .notNull()
      .default("waiting"),
    hostName: text("host_name").notNull(),
    guestName: text("guest_name"),
    hostTokenHash: text("host_token_hash").notNull(),
    guestTokenHash: text("guest_token_hash"),
    hostDeck: text("host_deck", { mode: "json" })
      .$type<StoredDeckRecipe>()
      .notNull(),
    guestDeck: text("guest_deck", { mode: "json" }).$type<StoredDeckRecipe>(),
    matchState: text("match_state", { mode: "json" }).$type<StoredMatchState>(),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("rooms_status_updated_idx").on(table.status, table.updatedAt),
  ]
);

export type Room = typeof rooms.$inferSelect;
export type NewRoom = typeof rooms.$inferInsert;

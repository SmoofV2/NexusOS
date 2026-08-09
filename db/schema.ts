import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const counters = sqliteTable("counters", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  unitLabel: text("unit_label").notNull(),
  currency: text("currency").notNull(),
  unitValueCents: integer("unit_value_cents").notNull(),
  currentCount: integer("current_count").notNull().default(0),
  siriPhrase: text("siri_phrase").notNull(),
  legacyDataSourceId: text("legacy_data_source_id"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const counterEvents = sqliteTable(
  "counter_events",
  {
    id: text("id").primaryKey(),
    idempotencyKey: text("idempotency_key").notNull(),
    counterId: text("counter_id")
      .notNull()
      .references(() => counters.id),
    action: text("action").notNull(),
    delta: integer("delta").notNull(),
    valueCents: integer("value_cents").notNull(),
    source: text("source").notNull(),
    note: text("note"),
    occurredAt: text("occurred_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("idx_counter_events_idempotency").on(table.idempotencyKey),
    index("idx_counter_events_counter_time").on(
      table.counterId,
      table.occurredAt,
    ),
  ],
);

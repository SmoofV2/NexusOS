/**
 * @deprecated Unused by the running app — db/*-store.ts each self-migrate
 * their own tables via hand-written SQL through `nexus:db-driver`, which is
 * the real source of truth for table shape. This file (and db/index.ts,
 * drizzle.config.ts, drizzle/*.sql) predate that and have drifted from it;
 * kept for reference only. See SELF_HOSTING.md for the actual Postgres
 * schema (db/migrations/postgres/0001_init.sql).
 */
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

export const counterSyncState = sqliteTable("counter_sync_state", {
  counterId: text("counter_id")
    .primaryKey()
    .references(() => counters.id),
  sourceOfTruth: text("source_of_truth").notNull().default("Data Jar"),
  transport: text("transport").notNull().default("Notion Pfand Log"),
  externalId: text("external_id"),
  externalCount: integer("external_count"),
  externalCreatedAt: text("external_created_at"),
  status: text("status").notNull().default("Wartet"),
  message: text("message").notNull().default("Noch kein Abgleich durchgeführt."),
  lastAttemptAt: text("last_attempt_at"),
  lastSuccessAt: text("last_success_at"),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    area: text("area").notNull(),
    status: text("status").notNull().default("Planung"),
    progress: integer("progress").notNull().default(0),
    nextStep: text("next_step").notNull().default("Nächsten Schritt festlegen"),
    dueLabel: text("due_label").notNull().default("Ohne Termin"),
    tone: text("tone").notNull().default("violet"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("idx_projects_status_updated").on(table.status, table.updatedAt)],
);

export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    projectId: text("project_id").references(() => projects.id),
    priority: text("priority").notNull().default("Mittel"),
    groupLabel: text("group_label").notNull().default("Heute"),
    dueLabel: text("due_label").notNull().default("Heute"),
    completed: integer("completed", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("idx_tasks_completed_group").on(table.completed, table.groupLabel)],
);

export const knowledgeItems = sqliteTable(
  "knowledge_items",
  {
    id: text("id").primaryKey(),
    type: text("type").notNull().default("Notiz"),
    title: text("title").notNull(),
    area: text("area").notNull().default("Allgemein"),
    content: text("content").notNull().default(""),
    pinned: integer("pinned", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("idx_knowledge_updated").on(table.updatedAt),
    index("idx_knowledge_type").on(table.type),
  ],
);

export const projectNotes = sqliteTable(
  "project_notes",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id),
    title: text("title").notNull(),
    content: text("content").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("idx_project_notes_project_updated").on(table.projectId, table.updatedAt)],
);

export const calendarEvents = sqliteTable(
  "calendar_events",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    startTime: text("start_time"),
    endTime: text("end_time"),
    allDay: integer("all_day", { mode: "boolean" }).notNull().default(false),
    eventType: text("event_type").notNull().default("Termin"),
    projectId: text("project_id").references(() => projects.id),
    location: text("location").notNull().default(""),
    notes: text("notes").notNull().default(""),
    status: text("status").notNull().default("Geplant"),
    source: text("source").notNull().default("NEXUS"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("idx_calendar_events_start").on(table.startDate, table.startTime)],
);

export const reviewSessions = sqliteTable(
  "review_sessions",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull().default("Weekly"),
    periodKey: text("period_key").notNull(),
    status: text("status").notNull().default("In Arbeit"),
    completedStepsJson: text("completed_steps_json").notNull().default("[]"),
    bottleneck: text("bottleneck").notNull().default(""),
    goalsJson: text("goals_json").notNull().default('["","",""]'),
    nextAction: text("next_action").notNull().default(""),
    notes: text("notes").notNull().default(""),
    completedAt: text("completed_at"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("idx_review_sessions_kind_period").on(table.kind, table.periodKey),
    index("idx_review_sessions_updated").on(table.updatedAt),
  ],
);

export const backups = sqliteTable(
  "backups",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    kind: text("kind").notNull().default("Manuell"),
    snapshotJson: text("snapshot_json").notNull(),
    projectCount: integer("project_count").notNull().default(0),
    taskCount: integer("task_count").notNull().default(0),
    knowledgeCount: integer("knowledge_count").notNull().default(0),
    noteCount: integer("note_count").notNull().default(0),
    counterCount: integer("counter_count").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("idx_backups_created").on(table.createdAt)],
);

export const backupRestores = sqliteTable(
  "backup_restores",
  {
    id: text("id").primaryKey(),
    backupId: text("backup_id")
      .notNull()
      .references(() => backups.id),
    safetyBackupId: text("safety_backup_id")
      .notNull()
      .references(() => backups.id),
    status: text("status").notNull().default("In Arbeit"),
    restoredCountsJson: text("restored_counts_json").notNull().default("{}"),
    message: text("message").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    completedAt: text("completed_at"),
  },
  (table) => [index("idx_backup_restores_created").on(table.createdAt)],
);

export const dataImports = sqliteTable(
  "data_imports",
  {
    id: text("id").primaryKey(),
    filename: text("filename").notNull(),
    format: text("format").notNull(),
    mode: text("mode").notNull(),
    backupId: text("backup_id")
      .notNull()
      .references(() => backups.id),
    restoreId: text("restore_id").references(() => backupRestores.id),
    status: text("status").notNull().default("In Arbeit"),
    countsJson: text("counts_json").notNull().default("{}"),
    message: text("message").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    completedAt: text("completed_at"),
  },
  (table) => [index("idx_data_imports_created").on(table.createdAt)],
);

export const automationRules = sqliteTable(
  "automation_rules",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    triggerKey: text("trigger_key").notNull(),
    triggerLabel: text("trigger_label").notNull(),
    actionKey: text("action_key").notNull(),
    actionLabel: text("action_label").notNull(),
    source: text("source").notNull().default("NEXUS"),
    mode: text("mode").notNull().default("Vorbereitet"),
    description: text("description").notNull().default(""),
    enabled: integer("enabled", { mode: "boolean" }).notNull().default(false),
    runCount: integer("run_count").notNull().default(0),
    lastRunAt: text("last_run_at"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("idx_automation_rules_enabled_updated").on(table.enabled, table.updatedAt),
  ],
);

export const automationEvents = sqliteTable(
  "automation_events",
  {
    id: text("id").primaryKey(),
    ruleId: text("rule_id").references(() => automationRules.id),
    status: text("status").notNull().default("Hinweis"),
    title: text("title").notNull(),
    detail: text("detail").notNull().default(""),
    source: text("source").notNull().default("NEXUS"),
    occurredAt: text("occurred_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("idx_automation_events_time").on(table.occurredAt),
    index("idx_automation_events_rule_time").on(table.ruleId, table.occurredAt),
  ],
);

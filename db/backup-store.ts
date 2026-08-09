import { env } from "cloudflare:workers";
import { ensureAutomationStorage } from "./automation-store";
import { ensureCalendarStorage } from "./calendar-store";

export type BackupSummary = {
  id: string;
  name: string;
  kind: string;
  projectCount: number;
  taskCount: number;
  knowledgeCount: number;
  noteCount: number;
  counterCount: number;
  createdAt: string;
};

export type BackupDetail = BackupSummary & {
  snapshot: Record<string, unknown>;
};

export type RestoreSection = {
  key: string;
  label: string;
  currentCount: number;
  backupCount: number | null;
  action: "Ersetzen" | "Beibehalten";
};

export type RestorePreview = {
  backupId: string;
  format: string;
  compatible: boolean;
  sections: RestoreSection[];
  warnings: string[];
};

export type BackupRestore = {
  id: string;
  backupId: string;
  safetyBackupId: string;
  status: string;
  restoredCounts: Record<string, number>;
  message: string;
  createdAt: string;
  completedAt: string | null;
};

type BackupRow = {
  id: string;
  name: string;
  kind: string;
  snapshot_json: string;
  project_count: number;
  task_count: number;
  knowledge_count: number;
  note_count: number;
  counter_count: number;
  created_at: string;
};

type RestoreRow = {
  id: string;
  backup_id: string;
  safety_backup_id: string;
  status: string;
  restored_counts_json: string;
  message: string;
  created_at: string;
  completed_at: string | null;
};

type SnapshotData = Record<string, Array<Record<string, unknown>>>;

const supportedBackupFormats = new Set([
  "nexus-backup-v1",
  "nexus-backup-v2",
  "nexus-backup-v3",
]);

const requiredImportSections = [
  "projects",
  "tasks",
  "knowledgeItems",
  "projectNotes",
  "counters",
  "counterEvents",
  "counterSyncState",
] as const;

function database() {
  if (!env.DB) throw new Error("Der NEXUS-Datenspeicher ist nicht verbunden.");
  return env.DB;
}

let backupStorageReady: Promise<void> | null = null;

export function ensureBackupStorage() {
  if (!backupStorageReady) {
    const db = database();
    backupStorageReady = db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS backups (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'Manuell',
        snapshot_json TEXT NOT NULL,
        project_count INTEGER NOT NULL DEFAULT 0,
        task_count INTEGER NOT NULL DEFAULT 0,
        knowledge_count INTEGER NOT NULL DEFAULT 0,
        note_count INTEGER NOT NULL DEFAULT 0,
        counter_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`),
      db.prepare("CREATE INDEX IF NOT EXISTS idx_backups_created ON backups (created_at)"),
      db.prepare(`CREATE TABLE IF NOT EXISTS backup_restores (
        id TEXT PRIMARY KEY NOT NULL,
        backup_id TEXT NOT NULL,
        safety_backup_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'In Arbeit',
        restored_counts_json TEXT NOT NULL DEFAULT '{}',
        message TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        completed_at TEXT,
        FOREIGN KEY (backup_id) REFERENCES backups(id),
        FOREIGN KEY (safety_backup_id) REFERENCES backups(id)
      )`),
      db.prepare("CREATE INDEX IF NOT EXISTS idx_backup_restores_created ON backup_restores (created_at)"),
    ]).then(() => undefined).catch((error) => {
      backupStorageReady = null;
      throw error;
    });
  }
  return backupStorageReady;
}

async function rows(table: string) {
  try {
    const result = await database().prepare(`SELECT * FROM ${table}`).all<Record<string, unknown>>();
    return result.results;
  } catch {
    return [];
  }
}

async function buildSnapshot() {
  const [projects, tasks, knowledgeItems, projectNotes, reviewSessions, counters, counterEvents, counterSyncState, automationRules, automationEvents, calendarEvents] = await Promise.all([
    rows("projects"),
    rows("tasks"),
    rows("knowledge_items"),
    rows("project_notes"),
    rows("review_sessions"),
    rows("counters"),
    rows("counter_events"),
    rows("counter_sync_state"),
    rows("automation_rules"),
    rows("automation_events"),
    rows("calendar_events"),
  ]);
  const snapshot = {
    format: "nexus-backup-v3",
    createdAt: new Date().toISOString(),
    data: { projects, tasks, knowledgeItems, projectNotes, reviewSessions, counters, counterEvents, counterSyncState, automationRules, automationEvents, calendarEvents },
  };
  return {
    snapshot,
    counts: {
      projects: projects.length,
      tasks: tasks.length,
      knowledge: knowledgeItems.length,
      notes: projectNotes.length,
      counters: counters.length,
    },
  };
}

function summary(row: BackupRow): BackupSummary {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    projectCount: row.project_count,
    taskCount: row.task_count,
    knowledgeCount: row.knowledge_count,
    noteCount: row.note_count,
    counterCount: row.counter_count,
    createdAt: row.created_at,
  };
}

export async function createBackup(name: string, kind = "Manuell") {
  await ensureBackupStorage();
  await ensureAutomationStorage();
  await ensureCalendarStorage();
  const { snapshot, counts } = await buildSnapshot();
  const id = crypto.randomUUID();
  await database().prepare(`INSERT INTO backups
    (id, name, kind, snapshot_json, project_count, task_count, knowledge_count, note_count, counter_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(
      id,
      name.trim().slice(0, 120) || "NEXUS Backup",
      kind,
      JSON.stringify(snapshot),
      counts.projects,
      counts.tasks,
      counts.knowledge,
      counts.notes,
      counts.counters,
    )
    .run();
  return getBackup(id);
}

export async function ensureInitialBackup() {
  await ensureBackupStorage();
  const existing = await database().prepare("SELECT id FROM backups LIMIT 1").first<{ id: string }>();
  if (!existing) await createBackup("Startpunkt vor Projekt-Arbeitsräumen", "System");
}

export async function listBackups(): Promise<BackupSummary[]> {
  await ensureBackupStorage();
  const result = await database().prepare(`SELECT * FROM backups
    ORDER BY created_at DESC, id DESC`).all<BackupRow>();
  return result.results.map(summary);
}

export async function getBackup(id: string): Promise<BackupDetail | null> {
  await ensureBackupStorage();
  const row = await database().prepare("SELECT * FROM backups WHERE id = ?").bind(id).first<BackupRow>();
  if (!row) return null;
  return { ...summary(row), snapshot: JSON.parse(row.snapshot_json) as Record<string, unknown> };
}

export function snapshotData(snapshot: Record<string, unknown>) {
  if (!snapshot.data || typeof snapshot.data !== "object" || Array.isArray(snapshot.data)) return null;
  const data = snapshot.data as Record<string, unknown>;
  const normalized: SnapshotData = {};
  for (const [key, value] of Object.entries(data)) {
    if (!Array.isArray(value) || !value.every((row) => row && typeof row === "object" && !Array.isArray(row))) continue;
    normalized[key] = value as Array<Record<string, unknown>>;
  }
  return normalized;
}

function importedSnapshotDetails(snapshot: Record<string, unknown>) {
  const serialized = JSON.stringify(snapshot);
  if (serialized.length > 2_000_000) {
    throw new Error("Die Importdatei überschreitet die sichere Höchstgröße von 2 MB.");
  }
  const format = typeof snapshot.format === "string" ? snapshot.format : "";
  if (!supportedBackupFormats.has(format)) {
    throw new Error("Die Datei ist kein unterstütztes NEXUS-Backup (V1 bis V3).");
  }
  const data = snapshotData(snapshot);
  if (!data || !requiredImportSections.every((key) => Array.isArray(data[key]))) {
    throw new Error("Das NEXUS-Backup ist unvollständig und kann nicht sicher importiert werden.");
  }
  const totalRecords = Object.values(data).reduce((total, records) => total + records.length, 0);
  if (totalRecords > 2500) {
    throw new Error("Das Backup enthält mehr als 2.500 Einträge und ist für den geschützten Direktimport zu groß.");
  }
  return {
    format,
    data,
    counts: {
      projects: data.projects.length,
      tasks: data.tasks.length,
      knowledge: data.knowledgeItems.length,
      notes: data.projectNotes.length,
      counters: data.counters.length,
    },
  };
}

export async function previewImportedBackup(filename: string, snapshot: Record<string, unknown>) {
  await ensureBackupStorage();
  await ensureAutomationStorage();
  await ensureCalendarStorage();
  const { counts } = importedSnapshotDetails(snapshot);
  const imported: BackupDetail = {
    id: "import-preview",
    name: filename.trim().slice(0, 160) || "NEXUS Import",
    kind: "Importvorschau",
    snapshot,
    projectCount: counts.projects,
    taskCount: counts.tasks,
    knowledgeCount: counts.knowledge,
    noteCount: counts.notes,
    counterCount: counts.counters,
    createdAt: new Date().toISOString(),
  };
  return getRestorePreview(imported);
}

export async function createImportedBackup(filename: string, snapshot: Record<string, unknown>) {
  await ensureBackupStorage();
  await ensureAutomationStorage();
  await ensureCalendarStorage();
  const { counts } = importedSnapshotDetails(snapshot);
  const cleanFilename = filename.trim().slice(0, 160) || "NEXUS Backup.json";
  const name = cleanFilename.replace(/\.json$/i, "").trim().slice(0, 120) || "NEXUS Import";
  const id = crypto.randomUUID();
  await database().prepare(`INSERT INTO backups
    (id, name, kind, snapshot_json, project_count, task_count, knowledge_count, note_count, counter_count)
    VALUES (?, ?, 'Import', ?, ?, ?, ?, ?, ?)`)
    .bind(
      id,
      `Import · ${name}`,
      JSON.stringify(snapshot),
      counts.projects,
      counts.tasks,
      counts.knowledge,
      counts.notes,
      counts.counters,
    )
    .run();
  return getBackup(id);
}

async function tableCount(table: string) {
  try {
    const result = await database().prepare(`SELECT COUNT(*) AS count FROM ${table}`).first<{ count: number }>();
    return Number(result?.count ?? 0);
  } catch {
    return 0;
  }
}

export async function getRestorePreview(backup: BackupDetail): Promise<RestorePreview> {
  const data = snapshotData(backup.snapshot);
  const format = typeof backup.snapshot.format === "string" ? backup.snapshot.format : "unbekannt";
  const compatible = Boolean(data && requiredImportSections.every((key) => Array.isArray(data[key])));
  const current = await Promise.all([
    tableCount("projects"),
    tableCount("tasks"),
    tableCount("knowledge_items"),
    tableCount("project_notes"),
    tableCount("review_sessions"),
    tableCount("counters"),
    tableCount("counter_events"),
    tableCount("automation_rules"),
    tableCount("calendar_events"),
  ]);
  const sectionDefinitions = [
    ["projects", "Projekte", current[0]],
    ["tasks", "Aufgaben", current[1]],
    ["knowledgeItems", "Wissen", current[2]],
    ["projectNotes", "Projektnotizen", current[3]],
    ["reviewSessions", "Weekly Reviews", current[4]],
    ["counters", "Counter", current[5]],
    ["counterEvents", "Counter-Ereignisse", current[6]],
    ["automationRules", "Automationen", current[7]],
    ["calendarEvents", "Kalendertermine", current[8]],
  ] as const;
  const sections = sectionDefinitions.map(([key, label, currentCount]) => ({
    key,
    label,
    currentCount,
    backupCount: data && Array.isArray(data[key]) ? data[key].length : null,
    action: data && Array.isArray(data[key]) ? "Ersetzen" as const : "Beibehalten" as const,
  }));
  const warnings = [
    "Vor der Wiederherstellung wird automatisch ein aktuelles Sicherheitsbackup erstellt.",
    "Gespeicherte Backups und das Wiederherstellungsprotokoll werden nicht überschrieben.",
  ];
  if (!data?.automationRules) warnings.push("Dieses ältere Backup enthält keine Automationen; die aktuellen Regeln bleiben erhalten.");
  if (!data?.calendarEvents) warnings.push("Dieses ältere Backup enthält keinen Kalender; die aktuellen Termine bleiben erhalten.");
  return { backupId: backup.id, format, compatible, sections, warnings };
}

function restoreFromRow(row: RestoreRow): BackupRestore {
  let restoredCounts: Record<string, number> = {};
  try {
    restoredCounts = JSON.parse(row.restored_counts_json) as Record<string, number>;
  } catch {
    restoredCounts = {};
  }
  return {
    id: row.id,
    backupId: row.backup_id,
    safetyBackupId: row.safety_backup_id,
    status: row.status,
    restoredCounts,
    message: row.message,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

export async function listBackupRestores(limit = 10) {
  await ensureBackupStorage();
  const result = await database().prepare("SELECT * FROM backup_restores ORDER BY created_at DESC, id DESC LIMIT ?")
    .bind(Math.max(1, Math.min(limit, 50))).all<RestoreRow>();
  return result.results.map(restoreFromRow);
}

const restoreSpecs = {
  projects: { table: "projects", columns: ["id", "name", "area", "status", "progress", "next_step", "due_label", "tone", "created_at", "updated_at"] },
  tasks: { table: "tasks", columns: ["id", "title", "project_id", "priority", "group_label", "due_label", "completed", "created_at", "updated_at"] },
  knowledgeItems: { table: "knowledge_items", columns: ["id", "type", "title", "area", "content", "pinned", "created_at", "updated_at"] },
  projectNotes: { table: "project_notes", columns: ["id", "project_id", "title", "content", "created_at", "updated_at"] },
  reviewSessions: { table: "review_sessions", columns: ["id", "kind", "period_key", "status", "completed_steps_json", "bottleneck", "goals_json", "next_action", "notes", "completed_at", "created_at", "updated_at"] },
  counters: { table: "counters", columns: ["id", "name", "unit_label", "currency", "unit_value_cents", "current_count", "siri_phrase", "legacy_data_source_id", "created_at", "updated_at"] },
  counterEvents: { table: "counter_events", columns: ["id", "idempotency_key", "counter_id", "action", "delta", "value_cents", "source", "note", "occurred_at"] },
  counterSyncState: { table: "counter_sync_state", columns: ["counter_id", "source_of_truth", "transport", "external_id", "external_count", "external_created_at", "status", "message", "last_attempt_at", "last_success_at", "updated_at"] },
  automationRules: { table: "automation_rules", columns: ["id", "name", "trigger_key", "trigger_label", "action_key", "action_label", "source", "mode", "description", "enabled", "run_count", "last_run_at", "created_at", "updated_at"] },
  automationEvents: { table: "automation_events", columns: ["id", "rule_id", "status", "title", "detail", "source", "occurred_at"] },
  calendarEvents: { table: "calendar_events", columns: ["id", "title", "start_date", "end_date", "start_time", "end_time", "all_day", "event_type", "project_id", "location", "notes", "status", "source", "created_at", "updated_at"] },
} as const;

function bindValue(value: unknown): string | number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  throw new Error("Das Backup enthält einen ungültigen Datenwert.");
}

function insertStatements(key: keyof typeof restoreSpecs, records: Array<Record<string, unknown>>) {
  const spec = restoreSpecs[key];
  const placeholders = spec.columns.map(() => "?").join(", ");
  const sql = `INSERT INTO ${spec.table} (${spec.columns.join(", ")}) VALUES (${placeholders})`;
  return records.map((record) => database().prepare(sql).bind(...spec.columns.map((column) => bindValue(record[column]))));
}

export async function restoreBackup(backupId: string) {
  await ensureBackupStorage();
  const backup = await getBackup(backupId);
  if (!backup) return null;
  const data = snapshotData(backup.snapshot);
  if (!data || !requiredImportSections.every((key) => Array.isArray(data[key]))) {
    throw new Error("Dieses Backup ist nicht vollständig genug für eine sichere Wiederherstellung.");
  }
  const recordsToRestore = Object.values(data).reduce((total, records) => total + records.length, 0);
  if (recordsToRestore > 2500) throw new Error("Dieses Backup ist für die geschützte Direkt-Wiederherstellung zu groß.");

  const safetyBackup = await createBackup(`Sicherheitskopie vor „${backup.name}“`, "Vor Wiederherstellung");
  if (!safetyBackup) throw new Error("Das automatische Sicherheitsbackup konnte nicht erstellt werden.");
  const restoreId = crypto.randomUUID();
  const counts = Object.fromEntries(Object.entries(data).map(([key, records]) => [key, records.length]));
  await database().prepare(`INSERT INTO backup_restores
    (id, backup_id, safety_backup_id, status, restored_counts_json, message)
    VALUES (?, ?, ?, 'In Arbeit', ?, 'Wiederherstellung wurde vorbereitet.')`)
    .bind(restoreId, backup.id, safetyBackup.id, JSON.stringify(counts)).run();

  const restoreAutomations = Boolean(data.automationRules && data.automationEvents);
  const restoreReviews = Boolean(data.reviewSessions);
  const restoreCalendar = Boolean(data.calendarEvents);
  const deletes = [
    ...(restoreAutomations ? ["DELETE FROM automation_events", "DELETE FROM automation_rules"] : []),
    "DELETE FROM counter_events",
    "DELETE FROM counter_sync_state",
    "DELETE FROM counters",
    ...(restoreReviews ? ["DELETE FROM review_sessions"] : []),
    ...(restoreCalendar ? ["DELETE FROM calendar_events"] : []),
    "DELETE FROM project_notes",
    "DELETE FROM tasks",
    "DELETE FROM knowledge_items",
    "DELETE FROM projects",
  ].map((sql) => database().prepare(sql));

  const counterCounts = data.counters.map((record) => ({ id: bindValue(record.id), count: bindValue(record.current_count) }));
  const countersForInsert = data.counters.map((record) => ({ ...record, current_count: 0 }));
  const inserts = [
    ...insertStatements("projects", data.projects),
    ...(restoreCalendar ? insertStatements("calendarEvents", data.calendarEvents) : []),
    ...insertStatements("tasks", data.tasks),
    ...insertStatements("knowledgeItems", data.knowledgeItems),
    ...insertStatements("projectNotes", data.projectNotes),
    ...(restoreReviews ? insertStatements("reviewSessions", data.reviewSessions) : []),
    ...insertStatements("counters", countersForInsert),
    ...insertStatements("counterEvents", data.counterEvents),
    ...counterCounts.map((counter) => database().prepare("UPDATE counters SET current_count = ? WHERE id = ?").bind(counter.count, counter.id)),
    ...insertStatements("counterSyncState", data.counterSyncState),
    ...(restoreAutomations ? insertStatements("automationRules", data.automationRules) : []),
    ...(restoreAutomations ? insertStatements("automationEvents", data.automationEvents) : []),
  ];

  try {
    await database().batch([
      ...deletes,
      ...inserts,
      database().prepare("UPDATE backup_restores SET status = 'Erfolgreich', message = 'Der gewählte Stand wurde sicher wiederhergestellt.', completed_at = CURRENT_TIMESTAMP WHERE id = ?").bind(restoreId),
    ]);
    await database().prepare("PRAGMA optimize").run();
  } catch (error) {
    await database().prepare("UPDATE backup_restores SET status = 'Fehlgeschlagen', message = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(error instanceof Error ? error.message.slice(0, 500) : "Unbekannter Wiederherstellungsfehler", restoreId).run();
    throw error;
  }

  const restore = await database().prepare("SELECT * FROM backup_restores WHERE id = ?").bind(restoreId).first<RestoreRow>();
  return restore ? { restore: restoreFromRow(restore), safetyBackup } : null;
}

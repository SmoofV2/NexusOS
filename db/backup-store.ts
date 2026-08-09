import { env } from "cloudflare:workers";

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
  const [projects, tasks, knowledgeItems, projectNotes, reviewSessions, counters, counterEvents, counterSyncState] = await Promise.all([
    rows("projects"),
    rows("tasks"),
    rows("knowledge_items"),
    rows("project_notes"),
    rows("review_sessions"),
    rows("counters"),
    rows("counter_events"),
    rows("counter_sync_state"),
  ]);
  const snapshot = {
    format: "nexus-backup-v1",
    createdAt: new Date().toISOString(),
    data: { projects, tasks, knowledgeItems, projectNotes, reviewSessions, counters, counterEvents, counterSyncState },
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

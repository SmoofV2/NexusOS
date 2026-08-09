import { env } from "cloudflare:workers";
import {
  createImportedBackup,
  previewImportedBackup,
  restoreBackup,
  snapshotData,
  type RestorePreview,
} from "./backup-store";

export type DataImport = {
  id: string;
  filename: string;
  format: string;
  mode: string;
  backupId: string;
  restoreId: string | null;
  status: string;
  counts: Record<string, number>;
  message: string;
  createdAt: string;
  completedAt: string | null;
};

type ImportRow = {
  id: string;
  filename: string;
  format: string;
  mode: string;
  backup_id: string;
  restore_id: string | null;
  status: string;
  counts_json: string;
  message: string;
  created_at: string;
  completed_at: string | null;
};

function database() {
  if (!env.DB) throw new Error("Der NEXUS-Datenspeicher ist nicht verbunden.");
  return env.DB;
}

let importStorageReady: Promise<void> | null = null;

export function ensureImportStorage() {
  if (!importStorageReady) {
    const db = database();
    importStorageReady = db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS data_imports (
        id TEXT PRIMARY KEY NOT NULL,
        filename TEXT NOT NULL,
        format TEXT NOT NULL,
        mode TEXT NOT NULL,
        backup_id TEXT NOT NULL,
        restore_id TEXT,
        status TEXT NOT NULL DEFAULT 'In Arbeit',
        counts_json TEXT NOT NULL DEFAULT '{}',
        message TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        completed_at TEXT,
        FOREIGN KEY (backup_id) REFERENCES backups(id),
        FOREIGN KEY (restore_id) REFERENCES backup_restores(id)
      )`),
      db.prepare("CREATE INDEX IF NOT EXISTS idx_data_imports_created ON data_imports (created_at)"),
    ]).then(() => undefined).catch((error) => {
      importStorageReady = null;
      throw error;
    });
  }
  return importStorageReady;
}

function importFromRow(row: ImportRow): DataImport {
  let counts: Record<string, number> = {};
  try {
    counts = JSON.parse(row.counts_json) as Record<string, number>;
  } catch {
    counts = {};
  }
  return {
    id: row.id,
    filename: row.filename,
    format: row.format,
    mode: row.mode,
    backupId: row.backup_id,
    restoreId: row.restore_id,
    status: row.status,
    counts,
    message: row.message,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

function snapshotCounts(snapshot: Record<string, unknown>) {
  const data = snapshotData(snapshot) ?? {};
  return Object.fromEntries(Object.entries(data).map(([key, rows]) => [key, rows.length]));
}

export async function previewDataImport(filename: string, snapshot: Record<string, unknown>): Promise<RestorePreview> {
  return previewImportedBackup(filename, snapshot);
}

export async function listDataImports(limit = 20) {
  await ensureImportStorage();
  const result = await database().prepare("SELECT * FROM data_imports ORDER BY created_at DESC, id DESC LIMIT ?")
    .bind(Math.max(1, Math.min(limit, 50))).all<ImportRow>();
  return result.results.map(importFromRow);
}

export async function saveDataImport(filename: string, snapshot: Record<string, unknown>, restore: boolean) {
  await ensureImportStorage();
  const importedBackup = await createImportedBackup(filename, snapshot);
  if (!importedBackup) throw new Error("Der importierte Stand konnte nicht als Backup gesichert werden.");

  const id = crypto.randomUUID();
  const format = typeof snapshot.format === "string" ? snapshot.format : "unbekannt";
  const counts = snapshotCounts(snapshot);
  const mode = restore ? "Wiederhergestellt" : "Nur gespeichert";
  await database().prepare(`INSERT INTO data_imports
    (id, filename, format, mode, backup_id, status, counts_json, message)
    VALUES (?, ?, ?, ?, ?, 'In Arbeit', ?, 'Importdatei wurde als geschützter Backup-Stand gespeichert.')`)
    .bind(id, filename.trim().slice(0, 160), format, mode, importedBackup.id, JSON.stringify(counts)).run();

  try {
    if (!restore) {
      await database().prepare("UPDATE data_imports SET status = 'Erfolgreich', message = 'Die Datei wurde geprüft und als NEXUS-Backup gespeichert.', completed_at = CURRENT_TIMESTAMP WHERE id = ?")
        .bind(id).run();
    } else {
      const result = await restoreBackup(importedBackup.id);
      if (!result) throw new Error("Der importierte Backup-Stand wurde nicht gefunden.");
      await database().prepare("UPDATE data_imports SET restore_id = ?, status = 'Erfolgreich', message = 'Die Importdatei wurde gesichert und NEXUS mit automatischer Sicherheitskopie wiederhergestellt.', completed_at = CURRENT_TIMESTAMP WHERE id = ?")
        .bind(result.restore.id, id).run();
    }
  } catch (error) {
    await database().prepare("UPDATE data_imports SET status = 'Fehlgeschlagen', message = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(error instanceof Error ? error.message.slice(0, 500) : "Unbekannter Importfehler", id).run();
    throw error;
  }

  const row = await database().prepare("SELECT * FROM data_imports WHERE id = ?").bind(id).first<ImportRow>();
  return { importedBackup, dataImport: row ? importFromRow(row) : null };
}

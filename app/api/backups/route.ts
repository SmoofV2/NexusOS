import {
  createBackup,
  ensureInitialBackup,
  getBackup,
  getRestorePreview,
  listBackupRestores,
  listBackups,
  restoreBackup,
} from "../../../db/backup-store";
import { ensureAutomationStorage } from "../../../db/automation-store";
import { ensureContentStorage } from "../../../db/content-store";
import { readJsonObject } from "../json";

export async function GET(request: Request) {
  try {
    await ensureContentStorage();
    await ensureAutomationStorage();
    await ensureInitialBackup();
    const id = new URL(request.url).searchParams.get("id");
    if (id) {
      const backup = await getBackup(id);
      if (!backup) return Response.json({ error: "Backup nicht gefunden." }, { status: 404 });
      return Response.json({ backup, preview: await getRestorePreview(backup), restores: await listBackupRestores() });
    }
    return Response.json({ backups: await listBackups(), restores: await listBackupRestores() });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Backups nicht verfügbar" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const name = body && typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    if (!name) return Response.json({ error: "Bitte gib dem Backup einen Namen." }, { status: 400 });
    await ensureContentStorage();
    await ensureAutomationStorage();
    const backup = await createBackup(name);
    return Response.json({ backup }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Backup konnte nicht erstellt werden" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (!body || typeof body.id !== "string" || body.confirmation !== "WIEDERHERSTELLEN") {
      return Response.json({ error: "Die eindeutige Wiederherstellungsbestätigung fehlt." }, { status: 400 });
    }
    await ensureContentStorage();
    await ensureAutomationStorage();
    const result = await restoreBackup(body.id.slice(0, 120));
    if (!result) return Response.json({ error: "Backup nicht gefunden." }, { status: 404 });
    return Response.json({
      ...result,
      backups: await listBackups(),
      restores: await listBackupRestores(),
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Wiederherstellung fehlgeschlagen" },
      { status: 500 },
    );
  }
}

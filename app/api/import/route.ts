import { ensureAutomationStorage } from "../../../db/automation-store";
import { ensureCalendarStorage } from "../../../db/calendar-store";
import { ensureContentStorage } from "../../../db/content-store";
import {
  listDataImports,
  previewDataImport,
  saveDataImport,
} from "../../../db/import-store";
import { readJsonObject } from "../json";

function importPayload(body: Record<string, unknown> | null) {
  const filename = body && typeof body.filename === "string" ? body.filename.trim().slice(0, 160) : "";
  const snapshot = body?.snapshot && typeof body.snapshot === "object" && !Array.isArray(body.snapshot)
    ? body.snapshot as Record<string, unknown>
    : null;
  if (!filename || !snapshot) throw new Error("Bitte wähle eine gültige NEXUS-Backup-Datei aus.");
  return { filename, snapshot };
}

export async function GET() {
  try {
    await ensureContentStorage();
    return Response.json({ imports: await listDataImports() });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Importverlauf nicht verfügbar" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const operation = body && typeof body.operation === "string" ? body.operation : "";
    const { filename, snapshot } = importPayload(body);
    await ensureContentStorage();
    await ensureAutomationStorage();
    await ensureCalendarStorage();

    if (operation === "preview") {
      return Response.json({ preview: await previewDataImport(filename, snapshot) });
    }
    if (operation === "save") {
      const result = await saveDataImport(filename, snapshot, false);
      return Response.json({ ...result, imports: await listDataImports() }, { status: 201 });
    }
    if (operation === "restore") {
      if (body?.confirmation !== "IMPORTIEREN") {
        return Response.json({ error: "Die eindeutige Importbestätigung fehlt." }, { status: 400 });
      }
      const result = await saveDataImport(filename, snapshot, true);
      return Response.json({ ...result, imports: await listDataImports() });
    }
    return Response.json({ error: "Unbekannte Importaktion." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Datenimport fehlgeschlagen";
    const clientError = /Bitte|kein unterstütztes|unvollständig|überschreitet|mehr als/.test(message);
    return Response.json({ error: message }, { status: clientError ? 400 : 500 });
  }
}

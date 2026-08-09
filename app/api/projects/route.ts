import {
  createProject,
  ensureContentStorage,
  listProjects,
} from "../../../db/content-store";
import { readJsonObject } from "../json";

const statuses = new Set(["Aktiv", "Planung", "Pausiert", "Abgeschlossen"]);
const tones = new Set(["violet", "blue", "green", "orange"]);

function text(value: unknown, fallback: string, max: number) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") return null;
  const normalized = value.trim().slice(0, max);
  return normalized || fallback;
}

export async function GET() {
  try {
    await ensureContentStorage();
    return Response.json({ projects: await listProjects() });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Projekte nicht verfügbar" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (!body) {
      return Response.json({ error: "Ungültige Projektdaten." }, { status: 400 });
    }

    const name = text(body.name, "", 120);
    const area = text(body.area, "Allgemein", 80);
    const nextStep = text(body.nextStep, "Nächsten Schritt festlegen", 180);
    const dueLabel = text(body.dueLabel, "Ohne Termin", 80);
    const status = typeof body.status === "string" && statuses.has(body.status) ? body.status : "Planung";
    const tone = typeof body.tone === "string" && tones.has(body.tone) ? body.tone : "violet";
    const progress = body.progress === undefined ? 0 : body.progress;

    if (!name || !area || !nextStep || !dueLabel) {
      return Response.json({ error: "Name und Textfelder müssen gültiger Text sein." }, { status: 400 });
    }
    if (typeof progress !== "number" || !Number.isInteger(progress) || progress < 0 || progress > 100) {
      return Response.json({ error: "Fortschritt muss zwischen 0 und 100 liegen." }, { status: 400 });
    }

    await ensureContentStorage();
    const project = await createProject({
      id: crypto.randomUUID(),
      name,
      area,
      status,
      progress,
      nextStep,
      dueLabel,
      tone,
    });
    return Response.json({ project }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Projekt konnte nicht gespeichert werden" },
      { status: 500 },
    );
  }
}

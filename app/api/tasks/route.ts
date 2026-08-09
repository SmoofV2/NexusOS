import {
  createTask,
  ensureContentStorage,
  listTasks,
  projectExists,
  updateTaskCompletion,
} from "../../../db/content-store";
import { readJsonObject } from "../json";

const priorities = new Set(["Hoch", "Mittel", "Niedrig"]);
const groups = new Set(["Heute", "Diese Woche", "Wartet"]);

function text(value: unknown, fallback: string, max: number) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") return null;
  const normalized = value.trim().slice(0, max);
  return normalized || fallback;
}

export async function GET(request: Request) {
  try {
    await ensureContentStorage();
    const projectId = new URL(request.url).searchParams.get("projectId") || undefined;
    return Response.json({ tasks: await listTasks(projectId) });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Aufgaben nicht verfügbar" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (!body) {
      return Response.json({ error: "Ungültige Aufgabendaten." }, { status: 400 });
    }

    const title = text(body.title, "", 160);
    const dueLabel = text(body.dueLabel, "Heute", 80);
    const priority = typeof body.priority === "string" && priorities.has(body.priority) ? body.priority : "Mittel";
    const groupLabel = typeof body.groupLabel === "string" && groups.has(body.groupLabel) ? body.groupLabel : "Heute";
    const projectId = body.projectId === undefined || body.projectId === null || body.projectId === ""
      ? null
      : typeof body.projectId === "string" ? body.projectId : undefined;

    if (!title || !dueLabel || projectId === undefined) {
      return Response.json({ error: "Titel, Termin und Projekt müssen gültig sein." }, { status: 400 });
    }

    await ensureContentStorage();
    if (projectId && !(await projectExists(projectId))) {
      return Response.json({ error: "Das gewählte Projekt existiert nicht." }, { status: 400 });
    }

    const task = await createTask({
      id: crypto.randomUUID(),
      title,
      projectId,
      priority,
      groupLabel,
      dueLabel,
    });
    return Response.json({ task }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Aufgabe konnte nicht gespeichert werden" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (!body) {
      return Response.json({ error: "Ungültige Aufgabendaten." }, { status: 400 });
    }
    if (typeof body.id !== "string" || body.id.length < 1 || typeof body.completed !== "boolean") {
      return Response.json({ error: "Aufgabe und Status fehlen." }, { status: 400 });
    }

    await ensureContentStorage();
    const task = await updateTaskCompletion(body.id, body.completed);
    if (!task) return Response.json({ error: "Aufgabe nicht gefunden." }, { status: 404 });
    return Response.json({ task });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Aufgabe konnte nicht aktualisiert werden" },
      { status: 500 },
    );
  }
}

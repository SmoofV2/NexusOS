import {
  createProjectNote,
  ensureContentStorage,
  listProjectNotes,
  projectExists,
} from "../../../db/content-store";
import { readJsonObject } from "../json";

function text(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().slice(0, max);
  return normalized || null;
}

export async function GET(request: Request) {
  try {
    const projectId = new URL(request.url).searchParams.get("projectId");
    if (!projectId) return Response.json({ error: "Projekt-ID fehlt." }, { status: 400 });
    await ensureContentStorage();
    if (!(await projectExists(projectId))) {
      return Response.json({ error: "Projekt nicht gefunden." }, { status: 404 });
    }
    return Response.json({ notes: await listProjectNotes(projectId) });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Notizen nicht verfügbar" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const projectId = body && typeof body.projectId === "string" ? body.projectId : null;
    const title = body ? text(body.title, 120) : null;
    const content = body ? text(body.content, 5000) : null;
    if (!projectId || !title || !content) {
      return Response.json({ error: "Projekt, Titel und Notiztext werden benötigt." }, { status: 400 });
    }
    await ensureContentStorage();
    if (!(await projectExists(projectId))) {
      return Response.json({ error: "Projekt nicht gefunden." }, { status: 404 });
    }
    const note = await createProjectNote({ id: crypto.randomUUID(), projectId, title, content });
    return Response.json({ note }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Notiz konnte nicht gespeichert werden" },
      { status: 500 },
    );
  }
}

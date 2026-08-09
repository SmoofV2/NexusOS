import {
  createKnowledgeItem,
  ensureContentStorage,
  listKnowledgeItems,
} from "../../../db/content-store";
import { readJsonObject } from "../json";

const types = new Set(["Notiz", "Idee", "Entscheidung", "Referenz", "Konzept"]);

function text(value: unknown, fallback: string, max: number) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") return null;
  const normalized = value.trim().slice(0, max);
  return normalized || fallback;
}

export async function GET() {
  try {
    await ensureContentStorage();
    return Response.json({ items: await listKnowledgeItems() });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Wissen nicht verfügbar" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (!body) {
      return Response.json({ error: "Ungültige Wissensdaten." }, { status: 400 });
    }

    const title = text(body.title, "", 160);
    const area = text(body.area, "Allgemein", 80);
    const content = text(body.content, "", 4000);
    const type = typeof body.type === "string" && types.has(body.type) ? body.type : "Notiz";
    const pinned = body.pinned === true;
    if (!title || !area || content === null) {
      return Response.json({ error: "Titel, Bereich und Inhalt müssen gültiger Text sein." }, { status: 400 });
    }

    await ensureContentStorage();
    const item = await createKnowledgeItem({
      id: crypto.randomUUID(),
      type,
      title,
      area,
      content,
      pinned,
    });
    return Response.json({ item }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Eintrag konnte nicht gespeichert werden" },
      { status: 500 },
    );
  }
}

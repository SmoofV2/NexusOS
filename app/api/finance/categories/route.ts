import { createCategory, deleteCategory, ensureFinanceStorage, listCategories } from "../../../../db/finance-store";
import { readJsonObject } from "../../json";

const kinds = new Set(["Einnahme", "Ausgabe"]);
const tones = new Set(["violet", "blue", "green", "orange"]);

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Finanzen sind gerade nicht verfügbar.";
}

export async function GET() {
  try {
    await ensureFinanceStorage();
    return Response.json({ categories: await listCategories() });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const name = body && typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
    const kind = body && typeof body.kind === "string" && kinds.has(body.kind) ? body.kind : "Ausgabe";
    const tone = body && typeof body.tone === "string" && tones.has(body.tone) ? body.tone : "violet";
    if (!name) return Response.json({ error: "Bitte gib der Kategorie einen Namen." }, { status: 400 });

    await ensureFinanceStorage();
    const category = await createCategory({ id: crypto.randomUUID(), name, kind, tone });
    return Response.json({ category }, { status: 201 });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return Response.json({ error: "Kategorie-ID fehlt." }, { status: 400 });
    await ensureFinanceStorage();
    const category = await deleteCategory(id.slice(0, 120));
    if (!category) return Response.json({ error: "Kategorie nicht gefunden." }, { status: 404 });
    return Response.json({ category });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

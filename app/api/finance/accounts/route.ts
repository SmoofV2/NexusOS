import {
  createAccount,
  deleteAccount,
  ensureFinanceStorage,
  listAccountsWithBalances,
  updateAccount,
} from "../../../../db/finance-store";
import { readJsonObject } from "../../json";

const accountTypes = new Set(["Girokonto", "Bargeld", "Sparkonto", "Kreditkarte", "Sonstiges"]);

function text(value: unknown, fallback: string, max: number) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") return null;
  const normalized = value.trim().slice(0, max);
  return normalized || fallback;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Finanzen sind gerade nicht verfügbar.";
}

function parseInput(body: Record<string, unknown> | null) {
  if (!body) return null;
  const name = text(body.name, "", 120);
  const type = typeof body.type === "string" && accountTypes.has(body.type) ? body.type : "Girokonto";
  const currency = text(body.currency, "EUR", 8);
  const openingBalanceCents = Number.isInteger(body.openingBalanceCents) ? (body.openingBalanceCents as number) : 0;
  if (!name || !currency) return null;
  return { name, type, currency, openingBalanceCents };
}

export async function GET() {
  try {
    await ensureFinanceStorage();
    return Response.json({ accounts: await listAccountsWithBalances() });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = parseInput(await readJsonObject(request));
    if (!input) return Response.json({ error: "Bitte prüfe Name, Kontoart und Währung." }, { status: 400 });
    await ensureFinanceStorage();
    const account = await createAccount({ id: crypto.randomUUID(), ...input });
    return Response.json({ account }, { status: 201 });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJsonObject(request);
    const id = body && typeof body.id === "string" ? body.id.slice(0, 120) : "";
    const input = parseInput(body);
    if (!id || !input) return Response.json({ error: "Konto und gültige Daten werden benötigt." }, { status: 400 });
    await ensureFinanceStorage();
    const account = await updateAccount(id, input);
    if (!account) return Response.json({ error: "Konto nicht gefunden." }, { status: 404 });
    return Response.json({ account });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return Response.json({ error: "Konto-ID fehlt." }, { status: 400 });
    await ensureFinanceStorage();
    const account = await deleteAccount(id.slice(0, 120));
    if (!account) return Response.json({ error: "Konto nicht gefunden." }, { status: 404 });
    return Response.json({ account });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

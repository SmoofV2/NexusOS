import {
  createTransaction,
  deleteTransaction,
  ensureFinanceStorage,
  listTransactions,
  updateTransaction,
} from "../../../../db/finance-store";
import { readJsonObject } from "../../json";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Finanzen sind gerade nicht verfügbar.";
}

function parseInput(body: Record<string, unknown> | null) {
  if (!body) return null;
  const accountId = typeof body.accountId === "string" && body.accountId ? body.accountId.slice(0, 120) : "";
  const categoryId = body.categoryId === undefined || body.categoryId === null || body.categoryId === ""
    ? null
    : typeof body.categoryId === "string" ? body.categoryId.slice(0, 120) : undefined;
  const amountCents = Number.isInteger(body.amountCents) ? (body.amountCents as number) : null;
  const description = typeof body.description === "string" ? body.description.trim().slice(0, 240) : "";
  const occurredAt = typeof body.occurredAt === "string" && datePattern.test(body.occurredAt) ? body.occurredAt : "";
  if (!accountId || categoryId === undefined || amountCents === null || amountCents === 0 || !occurredAt) return null;
  return { accountId, categoryId, amountCents, description, occurredAt, source: "App" };
}

export async function GET(request: Request) {
  try {
    await ensureFinanceStorage();
    const url = new URL(request.url);
    const accountId = url.searchParams.get("accountId") || undefined;
    const categoryId = url.searchParams.get("categoryId") || undefined;
    const month = url.searchParams.get("month") || undefined;
    return Response.json({ transactions: await listTransactions({ accountId, categoryId, month }) });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = parseInput(await readJsonObject(request));
    if (!input) return Response.json({ error: "Bitte prüfe Konto, Betrag und Datum." }, { status: 400 });
    await ensureFinanceStorage();
    const transaction = await createTransaction({ id: crypto.randomUUID(), ...input });
    return Response.json({ transaction }, { status: 201 });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJsonObject(request);
    const id = body && typeof body.id === "string" ? body.id.slice(0, 120) : "";
    const input = parseInput(body);
    if (!id || !input) return Response.json({ error: "Transaktion und gültige Daten werden benötigt." }, { status: 400 });
    await ensureFinanceStorage();
    const transaction = await updateTransaction(id, input);
    if (!transaction) return Response.json({ error: "Transaktion nicht gefunden." }, { status: 404 });
    return Response.json({ transaction });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return Response.json({ error: "Transaktions-ID fehlt." }, { status: 400 });
    await ensureFinanceStorage();
    const transaction = await deleteTransaction(id.slice(0, 120));
    if (!transaction) return Response.json({ error: "Transaktion nicht gefunden." }, { status: 404 });
    return Response.json({ transaction });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

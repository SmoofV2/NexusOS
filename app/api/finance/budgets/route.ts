import { deleteBudget, ensureFinanceStorage, listBudgetProgress, upsertBudget } from "../../../../db/finance-store";
import { readJsonObject } from "../../json";

const periodPattern = /^\d{4}-\d{2}$/;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Finanzen sind gerade nicht verfügbar.";
}

export async function GET(request: Request) {
  try {
    await ensureFinanceStorage();
    const requestedPeriod = new URL(request.url).searchParams.get("period");
    const period = requestedPeriod && periodPattern.test(requestedPeriod)
      ? requestedPeriod
      : new Date().toISOString().slice(0, 7);
    return Response.json({ period, budgets: await listBudgetProgress(period) });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const categoryId = body && typeof body.categoryId === "string" ? body.categoryId.slice(0, 120) : "";
    const periodKey = body && typeof body.periodKey === "string" && periodPattern.test(body.periodKey) ? body.periodKey : "";
    const limitCents = body && Number.isInteger(body.limitCents) && (body.limitCents as number) > 0 ? body.limitCents as number : null;
    if (!categoryId || !periodKey || limitCents === null) {
      return Response.json({ error: "Bitte prüfe Kategorie, Monat und Budgethöhe." }, { status: 400 });
    }

    await ensureFinanceStorage();
    const budget = await upsertBudget({ id: crypto.randomUUID(), categoryId, periodKey, limitCents });
    return Response.json({ budget }, { status: 201 });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return Response.json({ error: "Budget-ID fehlt." }, { status: 400 });
    await ensureFinanceStorage();
    const budget = await deleteBudget(id.slice(0, 120));
    if (!budget) return Response.json({ error: "Budget nicht gefunden." }, { status: 404 });
    return Response.json({ budget });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

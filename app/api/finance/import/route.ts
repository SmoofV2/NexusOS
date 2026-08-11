import { createTransaction, ensureFinanceStorage, listAccountsWithBalances } from "../../../../db/finance-store";
import { readJsonObject } from "../../json";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

// Deliberately minimal CSV import: fixed column order `date,description,amount`,
// no quoted-field handling, no bank-format detection. Good enough for a
// manually prepared/exported CSV; can grow later if a real need shows up.
function parseCsv(csvText: string): Array<{ date: string; description: string; amountCents: number }> {
  const rows: Array<{ date: string; description: string; amountCents: number }> = [];
  for (const line of csvText.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [rawDate, rawDescription = "", rawAmount = ""] = trimmed.split(",");
    const date = rawDate?.trim() ?? "";
    if (!datePattern.test(date)) continue; // skips a header row too
    const amount = Number.parseFloat(rawAmount.trim());
    if (!Number.isFinite(amount) || amount === 0) continue;
    rows.push({ date, description: rawDescription.trim().slice(0, 240), amountCents: Math.round(amount * 100) });
  }
  return rows;
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const accountId = body && typeof body.accountId === "string" ? body.accountId.slice(0, 120) : "";
    const csvText = body && typeof body.csvText === "string" ? body.csvText : "";
    if (!accountId || !csvText.trim()) {
      return Response.json({ error: "Bitte wähle ein Konto und eine CSV-Datei." }, { status: 400 });
    }

    await ensureFinanceStorage();
    const accounts = await listAccountsWithBalances();
    if (!accounts.some((account) => account.id === accountId)) {
      return Response.json({ error: "Das gewählte Konto existiert nicht." }, { status: 400 });
    }

    const rows = parseCsv(csvText);
    if (!rows.length) {
      return Response.json({ error: "Keine gültigen Zeilen gefunden (erwartet: Datum,Beschreibung,Betrag)." }, { status: 400 });
    }
    if (rows.length > 1000) {
      return Response.json({ error: "Die Datei enthält mehr als 1.000 Zeilen — bitte in kleineren Abschnitten importieren." }, { status: 400 });
    }

    for (const row of rows) {
      await createTransaction({
        id: crypto.randomUUID(),
        accountId,
        categoryId: null,
        amountCents: row.amountCents,
        description: row.description,
        occurredAt: row.date,
        source: "Import",
      });
    }

    return Response.json({ imported: rows.length }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Der CSV-Import ist fehlgeschlagen." },
      { status: 500 },
    );
  }
}

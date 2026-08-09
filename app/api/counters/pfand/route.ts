import {
  addPfandEvent,
  ensureCounterStorage,
  getPfandCounter,
} from "../../../../db/counter-store";

const allowedSources = new Set(["App", "Shortcut", "Siri", "Correction"]);

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unbekannter Counter-Fehler";
}

export async function GET() {
  try {
    await ensureCounterStorage();
    return Response.json({ counter: await getPfandCounter() });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: string;
      bottles?: number;
      delta?: number;
      source?: string;
      note?: string;
      idempotencyKey?: string;
    };
    const delta = Number.isInteger(body.delta)
      ? Number(body.delta)
      : Number(body.bottles ?? 1);
    const action = body.action?.trim() || (delta < 0 ? "Removed" : "Added");
    const source = body.source?.trim() || "App";
    const idempotencyKey = body.idempotencyKey?.trim() || crypto.randomUUID();

    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 25) {
      return Response.json(
        { error: "bottles/delta muss zwischen -25 und 25 liegen und darf nicht 0 sein." },
        { status: 400 },
      );
    }
    if (!allowedSources.has(source)) {
      return Response.json({ error: "Unbekannte Quelle." }, { status: 400 });
    }
    if (idempotencyKey.length < 8 || idempotencyKey.length > 160) {
      return Response.json(
        { error: "Ungültiger Idempotency-Key." },
        { status: 400 },
      );
    }

    await ensureCounterStorage();
    const result = await addPfandEvent({
      id: crypto.randomUUID(),
      idempotencyKey,
      action,
      delta,
      source,
      note: body.note?.trim().slice(0, 240) || null,
    });

    return Response.json(result, { status: result.inserted ? 201 : 200 });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

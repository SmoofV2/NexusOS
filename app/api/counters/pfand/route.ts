import {
  addPfandEvent,
  ensureCounterStorage,
  getPfandCounter,
  markPfandSyncPending,
  recordPfandSyncFailure,
} from "../../../../db/counter-store";
import { synchronizePfandFromNotion } from "../../../../db/notion-counter-sync";

const allowedSources = new Set(["App", "Shortcut", "Siri", "Correction", "Data Jar"]);
const allowedActions = new Set(["Added", "Removed", "Correction"]);

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unbekannter Counter-Fehler";
}

export async function GET() {
  try {
    await ensureCounterStorage();
    try {
      await synchronizePfandFromNotion();
    } catch (syncError) {
      await recordPfandSyncFailure(errorMessage(syncError));
    }
    return Response.json(
      { counter: await getPfandCounter() },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ error: "Ungültiges JSON." }, { status: 400 });
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return Response.json({ error: "Die Anfrage muss ein JSON-Objekt enthalten." }, { status: 400 });
  }

  try {
    const body = rawBody as Record<string, unknown>;
    const delta = body.delta ?? body.bottles ?? 1;

    if (typeof delta !== "number" || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 25) {
      return Response.json(
        { error: "bottles/delta muss zwischen -25 und 25 liegen und darf nicht 0 sein." },
        { status: 400 },
      );
    }

    const action = body.action === undefined
      ? (delta < 0 ? "Removed" : "Added")
      : typeof body.action === "string" ? body.action.trim() : "";
    const source = body.source === undefined
      ? "App"
      : typeof body.source === "string" ? body.source.trim() : "";
    const idempotencyKey = body.idempotencyKey === undefined
      ? crypto.randomUUID()
      : typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";
    const note = body.note === undefined || body.note === null
      ? null
      : typeof body.note === "string" ? body.note.trim().slice(0, 240) || null : undefined;

    if (!allowedActions.has(action)) {
      return Response.json({ error: "Unbekannte Aktion." }, { status: 400 });
    }
    if ((action === "Added" && delta < 0) || (action === "Removed" && delta > 0)) {
      return Response.json({ error: "Aktion und Flaschenänderung widersprechen sich." }, { status: 400 });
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
    if (note === undefined) {
      return Response.json({ error: "note muss Text sein." }, { status: 400 });
    }

    await ensureCounterStorage();
    const result = await addPfandEvent({
      id: crypto.randomUUID(),
      idempotencyKey,
      action,
      delta,
      source,
      note,
    });

    if (result.rejected) {
      return Response.json(
        { error: "Der Pfandstand kann nicht unter 0 fallen.", counter: result.counter },
        { status: 409 },
      );
    }

    if (source === "App" && result.inserted) await markPfandSyncPending();

    return Response.json(
      { ...result, counter: await getPfandCounter() },
      { status: result.inserted ? 201 : 200 },
    );
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

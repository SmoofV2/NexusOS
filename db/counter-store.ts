import { getSqlDatabase } from "nexus:db-driver";

export type CounterEvent = {
  id: string;
  action: string;
  delta: number;
  valueCents: number;
  source: string;
  note: string | null;
  occurredAt: string;
};

export type PfandCounter = {
  id: string;
  name: string;
  unitLabel: string;
  currency: string;
  unitValueCents: number;
  currentCount: number;
  siriPhrase: string;
  legacyDataSourceId: string | null;
  updatedAt: string;
  events: CounterEvent[];
  sync: CounterSyncState;
};

export type CounterSyncState = {
  sourceOfTruth: string;
  transport: string;
  status: string;
  verified: boolean;
  externalCount: number | null;
  externalCreatedAt: string | null;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  message: string;
};

type CounterRow = {
  id: string;
  name: string;
  unit_label: string;
  currency: string;
  unit_value_cents: number;
  current_count: number;
  siri_phrase: string;
  legacy_data_source_id: string | null;
  updated_at: string;
};

type EventRow = {
  id: string;
  action: string;
  delta: number;
  value_cents: number;
  source: string;
  note: string | null;
  occurred_at: string;
};

type SyncStateRow = {
  external_id: string | null;
  source_of_truth: string;
  transport: string;
  external_count: number | null;
  external_created_at: string | null;
  status: string;
  message: string;
  last_attempt_at: string | null;
  last_success_at: string | null;
};

function getCounterDatabase() {
  return getSqlDatabase();
}

export async function ensureCounterStorage() {
  const db = getCounterDatabase();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS counters (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      unit_label TEXT NOT NULL,
      currency TEXT NOT NULL,
      unit_value_cents INTEGER NOT NULL,
      current_count INTEGER NOT NULL DEFAULT 0,
      siri_phrase TEXT NOT NULL,
      legacy_data_source_id TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS counter_events (
      id TEXT PRIMARY KEY NOT NULL,
      idempotency_key TEXT NOT NULL,
      counter_id TEXT NOT NULL,
      action TEXT NOT NULL,
      delta INTEGER NOT NULL,
      value_cents INTEGER NOT NULL,
      source TEXT NOT NULL,
      note TEXT,
      occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (counter_id) REFERENCES counters(id)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS counter_sync_state (
      counter_id TEXT PRIMARY KEY NOT NULL,
      source_of_truth TEXT NOT NULL DEFAULT 'Data Jar',
      transport TEXT NOT NULL DEFAULT 'Notion Pfand Log',
      external_id TEXT,
      external_count INTEGER,
      external_created_at TEXT,
      status TEXT NOT NULL DEFAULT 'Wartet',
      message TEXT NOT NULL DEFAULT 'Noch kein Abgleich durchgeführt.',
      last_attempt_at TEXT,
      last_success_at TEXT,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (counter_id) REFERENCES counters(id)
    )`),
    db.prepare(
      "CREATE UNIQUE INDEX IF NOT EXISTS idx_counter_events_idempotency ON counter_events (idempotency_key)",
    ),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS idx_counter_events_counter_time ON counter_events (counter_id, occurred_at)",
    ),
    // No DB trigger here (SQLite triggers have no portable Postgres
    // equivalent). addPfandEvent() below instead increments this row's
    // current_count in the same transaction as the guarded event insert.
    db
      .prepare(`INSERT INTO counters (
        id, name, unit_label, currency, unit_value_cents, current_count,
        siri_phrase, legacy_data_source_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO NOTHING`)
      .bind(
        "pfand",
        "Pfand",
        "Flaschen",
        "PLN",
        50,
        17,
        "Pfand dazu",
        "17ca9f3c-c722-4895-afdb-1147409d691a",
      ),
  ]);
}

export async function getPfandCounter(): Promise<PfandCounter> {
  const db = getCounterDatabase();
  const counter = await db
    .prepare("SELECT * FROM counters WHERE id = ?")
    .bind("pfand")
    .first<CounterRow>();

  if (!counter) throw new Error("Der Pfand-Counter konnte nicht geladen werden.");

  const result = await db
    .prepare(`SELECT id, action, delta, value_cents, source, note, occurred_at
      FROM counter_events
      WHERE counter_id = ?
      ORDER BY occurred_at DESC, id DESC
      LIMIT 12`)
    .bind("pfand")
    .all<EventRow>();

  const sync = await db
    .prepare(`SELECT external_id, source_of_truth, transport, external_count, external_created_at,
      status, message, last_attempt_at, last_success_at
      FROM counter_sync_state WHERE counter_id = ?`)
    .bind("pfand")
    .first<SyncStateRow>();

  return {
    id: counter.id,
    name: counter.name,
    unitLabel: counter.unit_label,
    currency: counter.currency,
    unitValueCents: counter.unit_value_cents,
    currentCount: counter.current_count,
    siriPhrase: counter.siri_phrase,
    legacyDataSourceId: counter.legacy_data_source_id,
    updatedAt: counter.updated_at,
    events: result.results.map((event) => ({
      id: event.id,
      action: event.action,
      delta: event.delta,
      valueCents: event.value_cents,
      source: event.source,
      note: event.note,
      occurredAt: event.occurred_at,
    })),
    sync: sync ? {
      sourceOfTruth: sync.source_of_truth,
      transport: sync.transport,
      status: sync.status,
      verified: sync.status === "Synchron" && sync.external_count === counter.current_count && Boolean(sync.last_success_at),
      externalCount: sync.external_count,
      externalCreatedAt: sync.external_created_at,
      lastAttemptAt: sync.last_attempt_at,
      lastSuccessAt: sync.last_success_at,
      message: sync.message,
    } : {
      sourceOfTruth: "Data Jar",
      transport: "Notion Pfand Log",
      status: "Wartet",
      verified: false,
      externalCount: null,
      externalCreatedAt: null,
      lastAttemptAt: null,
      lastSuccessAt: null,
      message: "Der erste automatische Abgleich steht noch aus.",
    },
  };
}

export async function synchronizePfandBalance(input: {
  externalId: string;
  balance: number;
  externalCreatedAt: string;
  action: "Added" | "Returned" | "Correction" | "Reset";
  bottles: number;
  externalSource: string;
}) {
  await ensureCounterStorage();
  const db = getCounterDatabase();
  const previous = await db
    .prepare("SELECT external_id, external_count, external_created_at FROM counter_sync_state WHERE counter_id = ?")
    .bind("pfand")
    .first<{ external_id: string | null; external_count: number | null; external_created_at: string | null }>();

  const previousTime = previous?.external_created_at ? Date.parse(previous.external_created_at) : Number.NaN;
  const incomingTime = Date.parse(input.externalCreatedAt);
  if (Number.isFinite(previousTime) && Number.isFinite(incomingTime) && incomingTime < previousTime) {
    return { changed: false, ignored: true, conflict: false, counter: await getPfandCounter() };
  }

  const eventSize = Number.isInteger(input.bottles) && input.bottles > 0 ? input.bottles : 1;
  const expectedBalance = previous?.external_count === null || previous?.external_count === undefined
    ? null
    : input.action === "Added"
      ? previous.external_count + eventSize
      : input.action === "Returned"
        ? Math.max(0, previous.external_count - eventSize)
        : null;

  if (previous?.external_id !== input.externalId && expectedBalance !== null && expectedBalance !== input.balance) {
    await db.prepare(`INSERT INTO counter_sync_state (
        counter_id, source_of_truth, transport, status, message, last_attempt_at, updated_at
      ) VALUES ('pfand', 'Data Jar', 'Notion Pfand Log', 'Prüfen', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT(counter_id) DO UPDATE SET
        status = excluded.status,
        message = excluded.message,
        last_attempt_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP`)
      .bind(`Widersprüchlicher ${input.action}-Stand wurde nicht übernommen (${input.balance} statt ${expectedBalance}).`)
      .run();
    return { changed: false, ignored: false, conflict: true, counter: await getPfandCounter() };
  }

  let changed = false;
  if (previous?.external_id !== input.externalId) {
    const current = await db
      .prepare("SELECT current_count FROM counters WHERE id = ?")
      .bind("pfand")
      .first<{ current_count: number }>();
    if (!current) throw new Error("Der Pfand-Counter konnte nicht geladen werden.");
    const delta = input.balance - current.current_count;
    if (delta !== 0) {
      const result = await addPfandEvent({
        id: crypto.randomUUID(),
        idempotencyKey: `notion-pfand-${input.externalId}`,
        action: "Correction",
        delta,
        source: "Data Jar",
        note: "Automatischer Abgleich über den Notion-Pfand-Log",
      });
      changed = result.inserted;
    }
  }

  await db.prepare(`INSERT INTO counter_sync_state (
      counter_id, source_of_truth, transport, external_id, external_count,
      external_created_at, status, message, last_attempt_at, last_success_at, updated_at
    ) VALUES ('pfand', 'Data Jar', 'Notion Pfand Log', ?, ?, ?, 'Synchron', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT(counter_id) DO UPDATE SET
      source_of_truth = excluded.source_of_truth,
      transport = excluded.transport,
      external_id = excluded.external_id,
      external_count = excluded.external_count,
      external_created_at = excluded.external_created_at,
      status = excluded.status,
      message = excluded.message,
      last_attempt_at = CURRENT_TIMESTAMP,
      last_success_at = CURRENT_TIMESTAMP,
      updated_at = CURRENT_TIMESTAMP`)
    .bind(
      input.externalId,
      input.balance,
      input.externalCreatedAt,
      changed
        ? `NEXUS wurde auf ${input.balance} Flaschen aus Data Jar abgeglichen.`
        : `${input.balance} Flaschen wurden über ${input.externalSource || "Notion"} bestätigt.`,
    )
    .run();

  return { changed, ignored: false, conflict: false, counter: await getPfandCounter() };
}

export async function recordPfandSyncFailure(message: string) {
  await ensureCounterStorage();
  await getCounterDatabase().prepare(`INSERT INTO counter_sync_state (
      counter_id, source_of_truth, transport, status, message, last_attempt_at, updated_at
    ) VALUES ('pfand', 'Data Jar', 'Notion Pfand Log', 'Prüfen', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT(counter_id) DO UPDATE SET
      status = excluded.status,
      message = excluded.message,
      last_attempt_at = CURRENT_TIMESTAMP,
      updated_at = CURRENT_TIMESTAMP`)
    .bind(message.slice(0, 240))
    .run();
}

export async function markPfandSyncPending() {
  await ensureCounterStorage();
  await getCounterDatabase().prepare(`INSERT INTO counter_sync_state (
      counter_id, source_of_truth, transport, status, message, last_attempt_at, updated_at
    ) VALUES ('pfand', 'Data Jar', 'Notion Pfand Log', 'Ausstehend', 'Änderung wartet auf den nächsten Data-Jar-Abgleich.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT(counter_id) DO UPDATE SET
      status = excluded.status,
      message = excluded.message,
      last_attempt_at = CURRENT_TIMESTAMP,
      updated_at = CURRENT_TIMESTAMP`)
    .run();
}

export async function addPfandEvent(input: {
  id: string;
  idempotencyKey: string;
  action: string;
  delta: number;
  source: string;
  note?: string | null;
}) {
  const db = getCounterDatabase();
  const existing = await db
    .prepare("SELECT id FROM counter_events WHERE idempotency_key = ?")
    .bind(input.idempotencyKey)
    .first<{ id: string }>();

  if (existing) {
    return {
      inserted: false,
      duplicate: true,
      rejected: false,
      counter: await getPfandCounter(),
    };
  }

  // Two statements in one transaction, no DB trigger involved (portable to
  // both D1/SQLite and Postgres):
  //  1) insert the event, but only if it wouldn't take the balance negative
  //     — the WHERE guard reads counters.current_count as it stood before
  //     this transaction (neither statement here modifies that column, so
  //     both read the same pre-transaction value). ON CONFLICT DO NOTHING
  //     guards the idempotency-key race between the pre-check above and
  //     this insert.
  //  2) apply exactly the delta of the row (1) actually inserted, via a
  //     subquery keyed on this event's own id — 0/no-op if (1) inserted
  //     nothing (guard failed, or swallowed by the conflict race), and
  //     exactly `input.delta` if it did. This is an *increment*, not a
  //     recompute from all events, so it correctly preserves the seed row's
  //     starting balance (which predates any counter_events row).
  const [insertResult] = await db.batch<{ results: { id: string }[] }>([
    db
      .prepare(`INSERT INTO counter_events (
        id, idempotency_key, counter_id, action, delta, value_cents, source, note
      )
      SELECT ?, ?, counter.id, ?, ?, ? * counter.unit_value_cents, ?, ?
      FROM counters AS counter
      WHERE counter.id = 'pfand' AND counter.current_count + ? >= 0
      ON CONFLICT (idempotency_key) DO NOTHING
      RETURNING id`)
      .bind(
        input.id,
        input.idempotencyKey,
        input.action,
        input.delta,
        input.delta,
        input.source,
        input.note ?? null,
        input.delta,
      ),
    db.prepare(`UPDATE counters
      SET current_count = current_count + (SELECT COALESCE(SUM(delta), 0) FROM counter_events WHERE id = ?),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = 'pfand'`)
      .bind(input.id),
  ]);

  const inserted = insertResult.results[0] ?? null;

  if (!inserted) {
    const duplicate = await db
      .prepare("SELECT id FROM counter_events WHERE idempotency_key = ?")
      .bind(input.idempotencyKey)
      .first<{ id: string }>();
    return {
      inserted: false,
      duplicate: Boolean(duplicate),
      rejected: !duplicate,
      counter: await getPfandCounter(),
    };
  }

  return {
    inserted: true,
    duplicate: false,
    rejected: false,
    counter: await getPfandCounter(),
  };
}

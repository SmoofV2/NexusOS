import { env } from "cloudflare:workers";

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

function getCounterDatabase() {
  if (!env.DB) {
    throw new Error("Der dauerhafte Counter-Speicher ist nicht verbunden.");
  }
  return env.DB;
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
    db.prepare(
      "CREATE UNIQUE INDEX IF NOT EXISTS idx_counter_events_idempotency ON counter_events (idempotency_key)",
    ),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS idx_counter_events_counter_time ON counter_events (counter_id, occurred_at)",
    ),
    db.prepare(`CREATE TRIGGER IF NOT EXISTS trg_counter_events_apply
      AFTER INSERT ON counter_events
      BEGIN
        UPDATE counters
        SET current_count = MAX(0, current_count + NEW.delta),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = NEW.counter_id;
      END`),
    db
      .prepare(`INSERT OR IGNORE INTO counters (
        id, name, unit_label, currency, unit_value_cents, current_count,
        siri_phrase, legacy_data_source_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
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
  };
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

  const inserted = await db
    .prepare(`INSERT OR IGNORE INTO counter_events (
      id, idempotency_key, counter_id, action, delta, value_cents, source, note
    )
    SELECT ?, ?, counter.id, ?, ?, ? * counter.unit_value_cents, ?, ?
    FROM counters AS counter
    WHERE counter.id = 'pfand' AND counter.current_count + ? >= 0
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
    )
    .first<{ id: string }>();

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

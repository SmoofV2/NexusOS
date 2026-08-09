import { env } from "cloudflare:workers";

export type ReviewSession = {
  id: string;
  kind: "Weekly";
  periodKey: string;
  status: "In Arbeit" | "Abgeschlossen";
  completedSteps: string[];
  bottleneck: string;
  goals: [string, string, string];
  nextAction: string;
  notes: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type ReviewRow = {
  id: string;
  kind: "Weekly";
  period_key: string;
  status: "In Arbeit" | "Abgeschlossen";
  completed_steps_json: string;
  bottleneck: string;
  goals_json: string;
  next_action: string;
  notes: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

function database() {
  if (!env.DB) throw new Error("Der NEXUS-Datenspeicher ist nicht verbunden.");
  return env.DB;
}

let reviewStorageReady: Promise<void> | null = null;

export function ensureReviewStorage() {
  if (!reviewStorageReady) {
    const db = database();
    reviewStorageReady = db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS review_sessions (
        id TEXT PRIMARY KEY NOT NULL,
        kind TEXT NOT NULL DEFAULT 'Weekly',
        period_key TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'In Arbeit',
        completed_steps_json TEXT NOT NULL DEFAULT '[]',
        bottleneck TEXT NOT NULL DEFAULT '',
        goals_json TEXT NOT NULL DEFAULT '["","",""]',
        next_action TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        completed_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`),
      db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_review_sessions_kind_period ON review_sessions (kind, period_key)"),
      db.prepare("CREATE INDEX IF NOT EXISTS idx_review_sessions_updated ON review_sessions (updated_at)"),
      db.prepare("PRAGMA optimize"),
    ]).then(() => undefined).catch((error) => {
      reviewStorageReady = null;
      throw error;
    });
  }
  return reviewStorageReady;
}

function stringArray(value: string, length?: number) {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) return [];
    if (length === undefined) return parsed;
    return Array.from({ length }, (_, index) => parsed[index] ?? "");
  } catch {
    return [];
  }
}

function reviewFromRow(row: ReviewRow): ReviewSession {
  const goals = stringArray(row.goals_json, 3) as [string, string, string];
  return {
    id: row.id,
    kind: row.kind,
    periodKey: row.period_key,
    status: row.status,
    completedSteps: stringArray(row.completed_steps_json),
    bottleneck: row.bottleneck,
    goals,
    nextAction: row.next_action,
    notes: row.notes,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getOrCreateWeeklyReview(periodKey: string) {
  await database().prepare(`INSERT OR IGNORE INTO review_sessions (id, kind, period_key)
    VALUES (?, 'Weekly', ?)`).bind(crypto.randomUUID(), periodKey).run();
  const row = await database().prepare(`SELECT * FROM review_sessions
    WHERE kind = 'Weekly' AND period_key = ?`).bind(periodKey).first<ReviewRow>();
  if (!row) throw new Error("Der Weekly Review konnte nicht vorbereitet werden.");
  return reviewFromRow(row);
}

export async function listWeeklyReviews(limit = 6) {
  const result = await database().prepare(`SELECT * FROM review_sessions
    WHERE kind = 'Weekly' ORDER BY period_key DESC LIMIT ?`).bind(limit).all<ReviewRow>();
  return result.results.map(reviewFromRow);
}

export async function updateWeeklyReview(
  id: string,
  input: Pick<ReviewSession, "status" | "completedSteps" | "bottleneck" | "goals" | "nextAction" | "notes">,
) {
  const completedAt = input.status === "Abgeschlossen" ? new Date().toISOString() : null;
  const updated = await database().prepare(`UPDATE review_sessions SET
    status = ?, completed_steps_json = ?, bottleneck = ?, goals_json = ?,
    next_action = ?, notes = ?, completed_at = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? RETURNING id`)
    .bind(
      input.status,
      JSON.stringify(input.completedSteps),
      input.bottleneck,
      JSON.stringify(input.goals),
      input.nextAction,
      input.notes,
      completedAt,
      id,
    )
    .first<{ id: string }>();
  if (!updated) return null;
  const row = await database().prepare("SELECT * FROM review_sessions WHERE id = ?")
    .bind(id).first<ReviewRow>();
  return row ? reviewFromRow(row) : null;
}

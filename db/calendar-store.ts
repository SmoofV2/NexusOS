import { env } from "cloudflare:workers";

export type CalendarEvent = {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
  eventType: string;
  projectId: string | null;
  projectName: string | null;
  location: string;
  notes: string;
  status: string;
  source: string;
  createdAt: string;
  updatedAt: string;
};

export type CalendarEventInput = {
  title: string;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
  eventType: string;
  projectId: string | null;
  location: string;
  notes: string;
  status: string;
};

type CalendarRow = {
  id: string;
  title: string;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  all_day: number;
  event_type: string;
  project_id: string | null;
  project_name: string | null;
  location: string;
  notes: string;
  status: string;
  source: string;
  created_at: string;
  updated_at: string;
};

function database() {
  if (!env.DB) throw new Error("Der NEXUS-Datenspeicher ist nicht verbunden.");
  return env.DB;
}

let storageReady: Promise<void> | null = null;

async function initializeCalendarStorage() {
  const db = database();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS calendar_events (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      all_day INTEGER NOT NULL DEFAULT 0,
      event_type TEXT NOT NULL DEFAULT 'Termin',
      project_id TEXT,
      location TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Geplant',
      source TEXT NOT NULL DEFAULT 'NEXUS',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_calendar_events_start ON calendar_events (start_date, start_time)"),
  ]);
  await db.prepare("PRAGMA optimize").run();
}

export function ensureCalendarStorage() {
  if (!storageReady) {
    storageReady = initializeCalendarStorage().catch((error) => {
      storageReady = null;
      throw error;
    });
  }
  return storageReady;
}

function fromRow(row: CalendarRow): CalendarEvent {
  return {
    id: row.id,
    title: row.title,
    startDate: row.start_date,
    endDate: row.end_date,
    startTime: row.start_time,
    endTime: row.end_time,
    allDay: Boolean(row.all_day),
    eventType: row.event_type,
    projectId: row.project_id,
    projectName: row.project_name,
    location: row.location,
    notes: row.notes,
    status: row.status,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const selectSql = `SELECT calendar_events.*, projects.name AS project_name
  FROM calendar_events
  LEFT JOIN projects ON projects.id = calendar_events.project_id`;

export async function listCalendarEvents(startDate?: string, endDate?: string) {
  await ensureCalendarStorage();
  const query = startDate && endDate
    ? database().prepare(`${selectSql} WHERE calendar_events.start_date <= ? AND calendar_events.end_date >= ? ORDER BY calendar_events.start_date, COALESCE(calendar_events.start_time, '00:00'), calendar_events.id`).bind(endDate, startDate)
    : database().prepare(`${selectSql} ORDER BY calendar_events.start_date, COALESCE(calendar_events.start_time, '00:00'), calendar_events.id LIMIT 500`);
  const result = await query.all<CalendarRow>();
  return result.results.map(fromRow);
}

export async function getCalendarEvent(id: string) {
  await ensureCalendarStorage();
  const row = await database().prepare(`${selectSql} WHERE calendar_events.id = ? LIMIT 1`).bind(id).first<CalendarRow>();
  return row ? fromRow(row) : null;
}

export async function createCalendarEvent(input: CalendarEventInput) {
  await ensureCalendarStorage();
  const id = crypto.randomUUID();
  await database().prepare(`INSERT INTO calendar_events
    (id, title, start_date, end_date, start_time, end_time, all_day, event_type, project_id, location, notes, status, source)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEXUS')`)
    .bind(id, input.title, input.startDate, input.endDate, input.startTime, input.endTime, input.allDay ? 1 : 0, input.eventType, input.projectId, input.location, input.notes, input.status)
    .run();
  return getCalendarEvent(id);
}

export async function updateCalendarEvent(id: string, input: CalendarEventInput) {
  await ensureCalendarStorage();
  await database().prepare(`UPDATE calendar_events SET
    title = ?, start_date = ?, end_date = ?, start_time = ?, end_time = ?, all_day = ?, event_type = ?, project_id = ?, location = ?, notes = ?, status = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?`)
    .bind(input.title, input.startDate, input.endDate, input.startTime, input.endTime, input.allDay ? 1 : 0, input.eventType, input.projectId, input.location, input.notes, input.status, id)
    .run();
  return getCalendarEvent(id);
}

export async function deleteCalendarEvent(id: string) {
  await ensureCalendarStorage();
  const existing = await getCalendarEvent(id);
  if (!existing) return null;
  await database().prepare("DELETE FROM calendar_events WHERE id = ?").bind(id).run();
  return existing;
}

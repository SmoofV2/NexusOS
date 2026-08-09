-- NEXUS OS V3 — self-hosted Postgres schema (migration 0001)
--
-- Transcribed directly from the CREATE TABLE/INDEX statements each
-- db/*-store.ts module already runs against Cloudflare D1 (see
-- ensureXStorage() in each file) — that raw SQL, not db/schema.ts's unused
-- Drizzle schema, is the real source of truth for table shape. Translations
-- applied here (see db/driver/postgres.ts and the migration plan notes):
--   * booleans (completed/pinned/all_day/enabled) stay INTEGER, not
--     BOOLEAN — the app reads/writes them as raw 0/1 everywhere
--   * *_json columns stay TEXT — the app already does manual JSON
--     stringify/parse
--   * CURRENT_TIMESTAMP defaults become an explicit to_char(...) expression
--     that reproduces SQLite's "YYYY-MM-DD HH:MM:SS" text format, so
--     lexicographic ORDER BY on these TEXT columns keeps working the same
--     way against rows written by either backend
--
-- Applied once via db/migrations/postgres/run-migrations.mjs, tracked in
-- schema_migrations. The app's own ensureXStorage() guards still run too
-- (harmless — CREATE TABLE IF NOT EXISTS is a no-op the second time).

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);

-- Auth (self-hosted only — AUTH_MODE=password; see middleware.ts).
-- Postgres-backed rather than a single .env password so a second account
-- can be added later without a schema change, and individual sessions can
-- be revoked (logout) instead of only a blanket secret rotation.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

-- Counter (Pfand).
CREATE TABLE IF NOT EXISTS counters (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  unit_label TEXT NOT NULL,
  currency TEXT NOT NULL,
  unit_value_cents INTEGER NOT NULL,
  current_count INTEGER NOT NULL DEFAULT 0,
  siri_phrase TEXT NOT NULL,
  legacy_data_source_id TEXT,
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);

CREATE TABLE IF NOT EXISTS counter_events (
  id TEXT PRIMARY KEY NOT NULL,
  idempotency_key TEXT NOT NULL,
  counter_id TEXT NOT NULL REFERENCES counters(id),
  action TEXT NOT NULL,
  delta INTEGER NOT NULL,
  value_cents INTEGER NOT NULL,
  source TEXT NOT NULL,
  note TEXT,
  occurred_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_counter_events_idempotency ON counter_events (idempotency_key);
CREATE INDEX IF NOT EXISTS idx_counter_events_counter_time ON counter_events (counter_id, occurred_at);

CREATE TABLE IF NOT EXISTS counter_sync_state (
  counter_id TEXT PRIMARY KEY NOT NULL REFERENCES counters(id),
  source_of_truth TEXT NOT NULL DEFAULT 'Data Jar',
  transport TEXT NOT NULL DEFAULT 'Notion Pfand Log',
  external_id TEXT,
  external_count INTEGER,
  external_created_at TEXT,
  status TEXT NOT NULL DEFAULT 'Wartet',
  message TEXT NOT NULL DEFAULT 'Noch kein Abgleich durchgeführt.',
  last_attempt_at TEXT,
  last_success_at TEXT,
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);

-- Projects / tasks / knowledge / notes.
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Planung',
  progress INTEGER NOT NULL DEFAULT 0,
  next_step TEXT NOT NULL DEFAULT 'Nächsten Schritt festlegen',
  due_label TEXT NOT NULL DEFAULT 'Ohne Termin',
  tone TEXT NOT NULL DEFAULT 'violet',
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE INDEX IF NOT EXISTS idx_projects_status_updated ON projects (status, updated_at);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id),
  priority TEXT NOT NULL DEFAULT 'Mittel',
  group_label TEXT NOT NULL DEFAULT 'Heute',
  due_label TEXT NOT NULL DEFAULT 'Heute',
  completed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE INDEX IF NOT EXISTS idx_tasks_completed_group ON tasks (completed, group_label);

CREATE TABLE IF NOT EXISTS knowledge_items (
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL DEFAULT 'Notiz',
  title TEXT NOT NULL,
  area TEXT NOT NULL DEFAULT 'Allgemein',
  content TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE INDEX IF NOT EXISTS idx_knowledge_updated ON knowledge_items (updated_at);
CREATE INDEX IF NOT EXISTS idx_knowledge_type ON knowledge_items (type);

CREATE TABLE IF NOT EXISTS project_notes (
  id TEXT PRIMARY KEY NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id),
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE INDEX IF NOT EXISTS idx_project_notes_project_updated ON project_notes (project_id, updated_at);

-- Calendar.
CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  all_day INTEGER NOT NULL DEFAULT 0,
  event_type TEXT NOT NULL DEFAULT 'Termin',
  project_id TEXT REFERENCES projects(id),
  location TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Geplant',
  source TEXT NOT NULL DEFAULT 'NEXUS',
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE INDEX IF NOT EXISTS idx_calendar_events_start ON calendar_events (start_date, start_time);

-- Weekly review.
CREATE TABLE IF NOT EXISTS review_sessions (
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
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_review_sessions_kind_period ON review_sessions (kind, period_key);
CREATE INDEX IF NOT EXISTS idx_review_sessions_updated ON review_sessions (updated_at);

-- Backups / restore / import.
CREATE TABLE IF NOT EXISTS backups (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'Manuell',
  snapshot_json TEXT NOT NULL,
  project_count INTEGER NOT NULL DEFAULT 0,
  task_count INTEGER NOT NULL DEFAULT 0,
  knowledge_count INTEGER NOT NULL DEFAULT 0,
  note_count INTEGER NOT NULL DEFAULT 0,
  counter_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE INDEX IF NOT EXISTS idx_backups_created ON backups (created_at);

CREATE TABLE IF NOT EXISTS backup_restores (
  id TEXT PRIMARY KEY NOT NULL,
  backup_id TEXT NOT NULL REFERENCES backups(id),
  safety_backup_id TEXT NOT NULL REFERENCES backups(id),
  status TEXT NOT NULL DEFAULT 'In Arbeit',
  restored_counts_json TEXT NOT NULL DEFAULT '{}',
  message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_backup_restores_created ON backup_restores (created_at);

CREATE TABLE IF NOT EXISTS data_imports (
  id TEXT PRIMARY KEY NOT NULL,
  filename TEXT NOT NULL,
  format TEXT NOT NULL,
  mode TEXT NOT NULL,
  backup_id TEXT NOT NULL REFERENCES backups(id),
  restore_id TEXT REFERENCES backup_restores(id),
  status TEXT NOT NULL DEFAULT 'In Arbeit',
  counts_json TEXT NOT NULL DEFAULT '{}',
  message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_data_imports_created ON data_imports (created_at);

-- Automations.
CREATE TABLE IF NOT EXISTS automation_rules (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  trigger_key TEXT NOT NULL,
  trigger_label TEXT NOT NULL,
  action_key TEXT NOT NULL,
  action_label TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'NEXUS',
  mode TEXT NOT NULL DEFAULT 'Vorbereitet',
  description TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 0,
  run_count INTEGER NOT NULL DEFAULT 0,
  last_run_at TEXT,
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE INDEX IF NOT EXISTS idx_automation_rules_enabled_updated ON automation_rules (enabled, updated_at);

CREATE TABLE IF NOT EXISTS automation_events (
  id TEXT PRIMARY KEY NOT NULL,
  rule_id TEXT REFERENCES automation_rules(id),
  status TEXT NOT NULL DEFAULT 'Hinweis',
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'NEXUS',
  occurred_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE INDEX IF NOT EXISTS idx_automation_events_time ON automation_events (occurred_at);
CREATE INDEX IF NOT EXISTS idx_automation_events_rule_time ON automation_events (rule_id, occurred_at);

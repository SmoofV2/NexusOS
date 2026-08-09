import { getSqlDatabase } from "nexus:db-driver";

export type AutomationRule = {
  id: string;
  name: string;
  triggerKey: string;
  triggerLabel: string;
  actionKey: string;
  actionLabel: string;
  source: string;
  mode: string;
  description: string;
  enabled: boolean;
  runCount: number;
  lastRunAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AutomationEvent = {
  id: string;
  ruleId: string | null;
  status: "Erfolgreich" | "Fehlgeschlagen" | "Hinweis";
  title: string;
  detail: string;
  source: string;
  occurredAt: string;
};

type RuleRow = {
  id: string;
  name: string;
  trigger_key: string;
  trigger_label: string;
  action_key: string;
  action_label: string;
  source: string;
  mode: string;
  description: string;
  enabled: number;
  run_count: number;
  last_run_at: string | null;
  created_at: string;
  updated_at: string;
};

type EventRow = {
  id: string;
  rule_id: string | null;
  status: AutomationEvent["status"];
  title: string;
  detail: string;
  source: string;
  occurred_at: string;
};

function database() {
  return getSqlDatabase();
}

let storageReady: Promise<void> | null = null;

async function initializeAutomationStorage() {
  const db = database();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS automation_rules (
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
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_automation_rules_enabled_updated ON automation_rules (enabled, updated_at)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS automation_events (
      id TEXT PRIMARY KEY NOT NULL,
      rule_id TEXT,
      status TEXT NOT NULL DEFAULT 'Hinweis',
      title TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'NEXUS',
      occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (rule_id) REFERENCES automation_rules(id)
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_automation_events_time ON automation_events (occurred_at)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_automation_events_rule_time ON automation_events (rule_id, occurred_at)"),
    db.prepare(`INSERT INTO automation_rules
      (id, name, trigger_key, trigger_label, action_key, action_label, source, mode, description, enabled)
      VALUES ('automation-pfand-sync', 'Pfand dazu → NEXUS', 'shortcut-pfand', 'Siri / Kurzbefehl „Pfand dazu“', 'counter-event', 'Pfand-Ereignis speichern', 'Apple Kurzbefehle', 'Verbunden', 'Data Jar bleibt die führende Quelle; NEXUS übernimmt den aktualisierten Stand und protokolliert das Ereignis.', 1)
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO automation_rules
      (id, name, trigger_key, trigger_label, action_key, action_label, source, mode, description, enabled)
      VALUES ('automation-review-reminder', 'Weekly Review erinnern', 'weekly-review', 'Freitag · bevorzugte Uhrzeit', 'notification', 'Review-Hinweis erzeugen', 'NEXUS Review', 'Vorbereitet', 'Erinnert an den Weekly Review, sobald eine sichere Hintergrundausführung eingerichtet ist.', 0)
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO automation_rules
      (id, name, trigger_key, trigger_label, action_key, action_label, source, mode, description, enabled)
      VALUES ('automation-morning-focus', 'Tagesfokus vorbereiten', 'daily-focus', 'Morgens · beim ersten Öffnen', 'today-focus', 'Offene Fokus-Aufgaben bündeln', 'NEXUS Aufgaben', 'Vorbereitet', 'Bereitet die offenen Aufgaben für Heute & Woche vor, ohne Termine zu erfinden.', 0)
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO automation_rules
      (id, name, trigger_key, trigger_label, action_key, action_label, source, mode, description, enabled)
      VALUES ('automation-backup-reminder', 'Backup-Erinnerung', 'weekly-backup', 'Wöchentlich', 'backup-reminder', 'Backup-Hinweis erzeugen', 'NEXUS Backups', 'Vorbereitet', 'Fordert ein neues Backup an, wenn der letzte gespeicherte Stand zu alt ist.', 0)
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO automation_events
      (id, rule_id, status, title, detail, source)
      VALUES ('automation-event-center-ready', NULL, 'Hinweis', 'Automations-Zentrale eingerichtet', 'Regeln und Testläufe werden jetzt dauerhaft in NEXUS gespeichert.', 'NEXUS')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO automation_events
      (id, rule_id, status, title, detail, source)
      VALUES ('automation-event-pfand-connected', 'automation-pfand-sync', 'Erfolgreich', 'Pfand-Verbindung übernommen', 'Der vorhandene Sprachbefehl „Pfand dazu“ bleibt die aktive Eingabe.', 'Apple Kurzbefehle')
      ON CONFLICT (id) DO NOTHING`),
  ]);
}

export function ensureAutomationStorage() {
  if (!storageReady) {
    storageReady = initializeAutomationStorage().catch((error) => {
      storageReady = null;
      throw error;
    });
  }
  return storageReady;
}

function ruleFromRow(row: RuleRow): AutomationRule {
  return {
    id: row.id,
    name: row.name,
    triggerKey: row.trigger_key,
    triggerLabel: row.trigger_label,
    actionKey: row.action_key,
    actionLabel: row.action_label,
    source: row.source,
    mode: row.mode,
    description: row.description,
    enabled: Boolean(row.enabled),
    runCount: row.run_count,
    lastRunAt: row.last_run_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function eventFromRow(row: EventRow): AutomationEvent {
  return {
    id: row.id,
    ruleId: row.rule_id,
    status: row.status,
    title: row.title,
    detail: row.detail,
    source: row.source,
    occurredAt: row.occurred_at,
  };
}

export async function listAutomationRules() {
  const result = await database().prepare(
    "SELECT * FROM automation_rules ORDER BY enabled DESC, updated_at DESC, name ASC",
  ).all<RuleRow>();
  return (result.results ?? []).map(ruleFromRow);
}

export async function listAutomationEvents(limit = 30) {
  const result = await database().prepare(
    "SELECT * FROM automation_events ORDER BY occurred_at DESC, id DESC LIMIT ?",
  ).bind(Math.max(1, Math.min(limit, 100))).all<EventRow>();
  return (result.results ?? []).map(eventFromRow);
}

async function getAutomationRule(id: string) {
  const row = await database().prepare("SELECT * FROM automation_rules WHERE id = ? LIMIT 1").bind(id).first<RuleRow>();
  return row ? ruleFromRow(row) : null;
}

export async function setAutomationRuleEnabled(id: string, enabled: boolean) {
  const rule = await getAutomationRule(id);
  if (!rule) return null;
  const eventId = crypto.randomUUID();
  const title = enabled ? `Regel aktiviert: ${rule.name}` : `Regel pausiert: ${rule.name}`;
  await database().batch([
    database().prepare("UPDATE automation_rules SET enabled = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(enabled ? 1 : 0, id),
    database().prepare(`INSERT INTO automation_events
      (id, rule_id, status, title, detail, source)
      VALUES (?, ?, 'Hinweis', ?, ?, 'NEXUS Automationen')`).bind(
        eventId,
        id,
        title,
        enabled ? "Die Regel ist bereit. Externe Aktionen benötigen weiterhin ihre verbundene Quelle." : "Die Regel führt keine neuen Aktionen aus, bis sie wieder aktiviert wird.",
      ),
  ]);
  return getAutomationRule(id);
}

export async function testAutomationRule(id: string) {
  const rule = await getAutomationRule(id);
  if (!rule) return null;
  const eventId = crypto.randomUUID();
  await database().batch([
    database().prepare("UPDATE automation_rules SET run_count = run_count + 1, last_run_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(id),
    database().prepare(`INSERT INTO automation_events
      (id, rule_id, status, title, detail, source)
      VALUES (?, ?, 'Erfolgreich', ?, 'Die Regel wurde ohne externe Änderung geprüft.', 'NEXUS Testlauf')`).bind(
        eventId,
        id,
        `Testlauf: ${rule.name}`,
      ),
  ]);
  const updatedRule = await getAutomationRule(id);
  const event = await database().prepare("SELECT * FROM automation_events WHERE id = ? LIMIT 1").bind(eventId).first<EventRow>();
  return updatedRule && event ? { rule: updatedRule, event: eventFromRow(event) } : null;
}

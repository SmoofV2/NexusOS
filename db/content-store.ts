import { getSqlDatabase } from "nexus:db-driver";
import { ensureInitialBackup } from "./backup-store";

export type NexusProject = {
  id: string;
  name: string;
  area: string;
  status: string;
  progress: number;
  nextStep: string;
  dueLabel: string;
  tone: string;
  createdAt: string;
  updatedAt: string;
};

export type NexusTask = {
  id: string;
  title: string;
  projectId: string | null;
  projectName: string;
  priority: string;
  groupLabel: string;
  dueLabel: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NexusKnowledgeItem = {
  id: string;
  type: string;
  title: string;
  area: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProjectNote = {
  id: string;
  projectId: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};

type ProjectRow = {
  id: string;
  name: string;
  area: string;
  status: string;
  progress: number;
  next_step: string;
  due_label: string;
  tone: string;
  created_at: string;
  updated_at: string;
};

type TaskRow = {
  id: string;
  title: string;
  project_id: string | null;
  project_name: string | null;
  priority: string;
  group_label: string;
  due_label: string;
  completed: number;
  created_at: string;
  updated_at: string;
};

type KnowledgeRow = {
  id: string;
  type: string;
  title: string;
  area: string;
  content: string;
  pinned: number;
  created_at: string;
  updated_at: string;
};

type ProjectNoteRow = {
  id: string;
  project_id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
};

function database() {
  return getSqlDatabase();
}

let storageReady: Promise<void> | null = null;

async function initializeContentStorage() {
  const db = database();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      area TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Planung',
      progress INTEGER NOT NULL DEFAULT 0,
      next_step TEXT NOT NULL DEFAULT 'Nächsten Schritt festlegen',
      due_label TEXT NOT NULL DEFAULT 'Ohne Termin',
      tone TEXT NOT NULL DEFAULT 'violet',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_projects_status_updated ON projects (status, updated_at)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      project_id TEXT,
      priority TEXT NOT NULL DEFAULT 'Mittel',
      group_label TEXT NOT NULL DEFAULT 'Heute',
      due_label TEXT NOT NULL DEFAULT 'Heute',
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_tasks_completed_group ON tasks (completed, group_label)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS knowledge_items (
      id TEXT PRIMARY KEY NOT NULL,
      type TEXT NOT NULL DEFAULT 'Notiz',
      title TEXT NOT NULL,
      area TEXT NOT NULL DEFAULT 'Allgemein',
      content TEXT NOT NULL DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_knowledge_updated ON knowledge_items (updated_at)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_knowledge_type ON knowledge_items (type)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS project_notes (
      id TEXT PRIMARY KEY NOT NULL,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_project_notes_project_updated ON project_notes (project_id, updated_at)"),
    db.prepare(`INSERT INTO projects
      (id, name, area, status, progress, next_step, due_label, tone)
      VALUES ('project-nexus-v3', 'NEXUS OS V3', 'System', 'Aktiv', 46, 'Datenphase fertigstellen', 'Heute', 'violet')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO projects
      (id, name, area, status, progress, next_step, due_label, tone)
      VALUES ('project-smartwatch', 'Smartwatch Setup', 'Devices', 'Aktiv', 64, 'Benachrichtigungen festlegen', 'Diese Woche', 'green')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO projects
      (id, name, area, status, progress, next_step, due_label, tone)
      VALUES ('project-home-server', 'Home Server', 'Infrastructure', 'Planung', 18, 'Hardware-Entscheidung treffen', 'Später', 'blue')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO projects
      (id, name, area, status, progress, next_step, due_label, tone)
      VALUES ('project-3d-printing', '3D Printing', 'Maker', 'Pausiert', 28, 'Erstes Modell auswählen', 'Ohne Termin', 'orange')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO tasks
      (id, title, project_id, priority, group_label, due_label)
      VALUES ('task-nexus-pages', 'Mehrseiten-System abschließen', 'project-nexus-v3', 'Hoch', 'Heute', 'Heute')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO tasks
      (id, title, project_id, priority, group_label, due_label)
      VALUES ('task-shortcut-api', 'Pfand-Kurzbefehl auf neue API umstellen', 'project-nexus-v3', 'Hoch', 'Heute', 'Danach')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO tasks
      (id, title, project_id, priority, group_label, due_label)
      VALUES ('task-v2-migration', 'V2-Datenfelder für Migration prüfen', NULL, 'Mittel', 'Diese Woche', 'Diese Woche')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO tasks
      (id, title, project_id, priority, group_label, due_label)
      VALUES ('task-home-server', 'Home-Server Hardware vergleichen', 'project-home-server', 'Mittel', 'Diese Woche', 'Diese Woche')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO tasks
      (id, title, project_id, priority, group_label, due_label)
      VALUES ('task-watch-focus', 'Smartwatch Fokus-Modi testen', 'project-smartwatch', 'Niedrig', 'Wartet', 'Wartet')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO knowledge_items
      (id, type, title, area, content, pinned)
      VALUES ('knowledge-platform', 'Entscheidung', 'NEXUS wird plattformunabhängig', 'System', 'NEXUS soll auf Apple, Windows, Android und Linux nutzbar sein.', 1)
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO knowledge_items
      (id, type, title, area, content)
      VALUES ('knowledge-v2-v3', 'Konzept', 'Notion V2 → V3 Datenmodell', 'NEXUS OS', 'Die bestehende Notion-Struktur dient als Vorlage für das eigene System.')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO knowledge_items
      (id, type, title, area, content)
      VALUES ('knowledge-siri', 'Referenz', 'Siri- und Shortcut-Architektur', 'Automation', 'Pfand dazu bleibt der Sprachbefehl für den Counter.')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO knowledge_items
      (id, type, title, area, content)
      VALUES ('knowledge-capture', 'Idee', 'Capture Center als universeller Eingang', 'Workflow', 'Aufgaben, Wissen und Projekte werden zentral erfasst.')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO knowledge_items
      (id, type, title, area, content)
      VALUES ('knowledge-server', 'Notiz', 'Home-Server Anforderungen', 'Infrastructure', 'Die spätere Plattform soll selbst gehostet werden können.')
      ON CONFLICT (id) DO NOTHING`),
    db.prepare(`INSERT INTO project_notes
      (id, project_id, title, content)
      VALUES ('note-nexus-data-core', 'project-nexus-v3', 'Datenkern', 'Projekte, Aufgaben und Wissen werden dauerhaft in NEXUS gespeichert.')
      ON CONFLICT (id) DO NOTHING`),
  ]);
  await ensureInitialBackup();
}

export function ensureContentStorage() {
  if (!storageReady) {
    storageReady = initializeContentStorage().catch((error) => {
      storageReady = null;
      throw error;
    });
  }
  return storageReady;
}

function projectFromRow(row: ProjectRow): NexusProject {
  return {
    id: row.id,
    name: row.name,
    area: row.area,
    status: row.status,
    progress: row.progress,
    nextStep: row.next_step,
    dueLabel: row.due_label,
    tone: row.tone,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function taskFromRow(row: TaskRow): NexusTask {
  return {
    id: row.id,
    title: row.title,
    projectId: row.project_id,
    projectName: row.project_name ?? "Inbox",
    priority: row.priority,
    groupLabel: row.group_label,
    dueLabel: row.due_label,
    completed: Boolean(row.completed),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function knowledgeFromRow(row: KnowledgeRow): NexusKnowledgeItem {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    area: row.area,
    content: row.content,
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function projectNoteFromRow(row: ProjectNoteRow): ProjectNote {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listProjects(): Promise<NexusProject[]> {
  const result = await database().prepare(`SELECT * FROM projects
    ORDER BY CASE status WHEN 'Aktiv' THEN 0 WHEN 'Planung' THEN 1 WHEN 'Pausiert' THEN 2 ELSE 3 END,
      updated_at DESC, name ASC`).all<ProjectRow>();
  return result.results.map(projectFromRow);
}

export async function projectExists(id: string) {
  return Boolean(await database().prepare("SELECT id FROM projects WHERE id = ?").bind(id).first());
}

export async function getProject(id: string) {
  const row = await database().prepare("SELECT * FROM projects WHERE id = ?").bind(id).first<ProjectRow>();
  return row ? projectFromRow(row) : null;
}

export async function createProject(input: Omit<NexusProject, "createdAt" | "updatedAt">) {
  await database().prepare(`INSERT INTO projects
    (id, name, area, status, progress, next_step, due_label, tone)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(input.id, input.name, input.area, input.status, input.progress, input.nextStep, input.dueLabel, input.tone)
    .run();
  const row = await database().prepare("SELECT * FROM projects WHERE id = ?").bind(input.id).first<ProjectRow>();
  if (!row) throw new Error("Das Projekt konnte nicht gespeichert werden.");
  return projectFromRow(row);
}

export async function updateProject(
  id: string,
  input: Pick<NexusProject, "name" | "area" | "status" | "progress" | "nextStep" | "dueLabel" | "tone">,
) {
  const updated = await database().prepare(`UPDATE projects SET
    name = ?, area = ?, status = ?, progress = ?, next_step = ?, due_label = ?, tone = ?,
    updated_at = CURRENT_TIMESTAMP WHERE id = ? RETURNING id`)
    .bind(input.name, input.area, input.status, input.progress, input.nextStep, input.dueLabel, input.tone, id)
    .first<{ id: string }>();
  return updated ? getProject(id) : null;
}

export async function listTasks(projectId?: string): Promise<NexusTask[]> {
  const baseQuery = `SELECT tasks.*, projects.name AS project_name
    FROM tasks LEFT JOIN projects ON projects.id = tasks.project_id`;
  const order = `ORDER BY tasks.completed ASC,
    CASE tasks.group_label WHEN 'Heute' THEN 0 WHEN 'Diese Woche' THEN 1 ELSE 2 END,
    tasks.created_at DESC`;
  const result = projectId
    ? await database().prepare(`${baseQuery} WHERE tasks.project_id = ? ${order}`).bind(projectId).all<TaskRow>()
    : await database().prepare(`${baseQuery} ${order}`).all<TaskRow>();
  return result.results.map(taskFromRow);
}

export async function createTask(input: Omit<NexusTask, "projectName" | "completed" | "createdAt" | "updatedAt">) {
  await database().prepare(`INSERT INTO tasks
    (id, title, project_id, priority, group_label, due_label)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(input.id, input.title, input.projectId, input.priority, input.groupLabel, input.dueLabel)
    .run();
  const row = await database().prepare(`SELECT tasks.*, projects.name AS project_name
    FROM tasks LEFT JOIN projects ON projects.id = tasks.project_id WHERE tasks.id = ?`)
    .bind(input.id).first<TaskRow>();
  if (!row) throw new Error("Die Aufgabe konnte nicht gespeichert werden.");
  return taskFromRow(row);
}

export async function updateTaskCompletion(id: string, completed: boolean) {
  const updated = await database().prepare(`UPDATE tasks SET completed = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? RETURNING id`).bind(completed ? 1 : 0, id).first<{ id: string }>();
  if (!updated) return null;
  const row = await database().prepare(`SELECT tasks.*, projects.name AS project_name
    FROM tasks LEFT JOIN projects ON projects.id = tasks.project_id WHERE tasks.id = ?`)
    .bind(id).first<TaskRow>();
  return row ? taskFromRow(row) : null;
}

export async function listKnowledgeItems(): Promise<NexusKnowledgeItem[]> {
  const result = await database().prepare(`SELECT * FROM knowledge_items
    ORDER BY pinned DESC, updated_at DESC, title ASC`).all<KnowledgeRow>();
  return result.results.map(knowledgeFromRow);
}

export async function createKnowledgeItem(input: Omit<NexusKnowledgeItem, "createdAt" | "updatedAt">) {
  await database().prepare(`INSERT INTO knowledge_items
    (id, type, title, area, content, pinned) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(input.id, input.type, input.title, input.area, input.content, input.pinned ? 1 : 0)
    .run();
  const row = await database().prepare("SELECT * FROM knowledge_items WHERE id = ?")
    .bind(input.id).first<KnowledgeRow>();
  if (!row) throw new Error("Der Wissenseintrag konnte nicht gespeichert werden.");
  return knowledgeFromRow(row);
}

export async function listProjectNotes(projectId: string): Promise<ProjectNote[]> {
  const result = await database().prepare(`SELECT * FROM project_notes
    WHERE project_id = ? ORDER BY updated_at DESC, title ASC`).bind(projectId).all<ProjectNoteRow>();
  return result.results.map(projectNoteFromRow);
}

export async function createProjectNote(input: Omit<ProjectNote, "createdAt" | "updatedAt">) {
  await database().prepare(`INSERT INTO project_notes
    (id, project_id, title, content) VALUES (?, ?, ?, ?)`)
    .bind(input.id, input.projectId, input.title, input.content)
    .run();
  const row = await database().prepare("SELECT * FROM project_notes WHERE id = ?")
    .bind(input.id).first<ProjectNoteRow>();
  if (!row) throw new Error("Die Projektnotiz konnte nicht gespeichert werden.");
  return projectNoteFromRow(row);
}

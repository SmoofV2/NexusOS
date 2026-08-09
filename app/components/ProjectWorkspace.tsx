"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- NEXUS uses full document navigation between its multi-page workspaces. */

import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  FileText,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  Target,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { NexusShell } from "./NexusShell";

type Tab = "overview" | "tasks" | "notes" | "settings";

type Project = {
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

type Task = {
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

type ProjectNote = {
  id: string;
  projectId: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};

const tabs = [
  { id: "overview", label: "Übersicht", icon: LayoutDashboard },
  { id: "tasks", label: "Aufgaben", icon: ListTodo },
  { id: "notes", label: "Notizen", icon: FileText },
  { id: "settings", label: "Einstellungen", icon: Settings },
] as const;

function displayTime(value: string) {
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<ProjectNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingTask, setSavingTask] = useState<string | null>(null);
  const [creatingTask, setCreatingTask] = useState(false);
  const [creatingNote, setCreatingNote] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [taskDraft, setTaskDraft] = useState({ title: "", priority: "Mittel", groupLabel: "Heute", dueLabel: "Heute" });
  const [noteDraft, setNoteDraft] = useState({ title: "", content: "" });
  const [settingsDraft, setSettingsDraft] = useState<Omit<Project, "id" | "createdAt" | "updatedAt"> | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [projectResponse, taskResponse, noteResponse] = await Promise.all([
          fetch(`/api/projects?id=${encodeURIComponent(projectId)}`),
          fetch(`/api/tasks?projectId=${encodeURIComponent(projectId)}`),
          fetch(`/api/project-notes?projectId=${encodeURIComponent(projectId)}`),
        ]);
        const projectData = await projectResponse.json() as { project?: Project; error?: string };
        const taskData = await taskResponse.json() as { tasks?: Task[]; error?: string };
        const noteData = await noteResponse.json() as { notes?: ProjectNote[]; error?: string };
        if (!projectResponse.ok || !projectData.project) throw new Error(projectData.error || "Projekt nicht verfügbar");
        if (!taskResponse.ok || !taskData.tasks) throw new Error(taskData.error || "Aufgaben nicht verfügbar");
        if (!noteResponse.ok || !noteData.notes) throw new Error(noteData.error || "Notizen nicht verfügbar");
        if (!cancelled) {
          setProject(projectData.project);
          setTasks(taskData.tasks);
          setNotes(noteData.notes);
          setSettingsDraft({
            name: projectData.project.name,
            area: projectData.project.area,
            status: projectData.project.status,
            progress: projectData.project.progress,
            nextStep: projectData.project.nextStep,
            dueLabel: projectData.project.dueLabel,
            tone: projectData.project.tone,
          });
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : "Projekt nicht verfügbar");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [projectId]);

  const completedTasks = useMemo(() => tasks.filter((task) => task.completed).length, [tasks]);
  const openTasks = tasks.length - completedTasks;

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  }

  async function toggleTask(task: Task) {
    if (savingTask) return;
    setSavingTask(task.id);
    setError("");
    const completed = !task.completed;
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, completed } : item));
    try {
      const response = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, completed }),
      });
      const data = await response.json() as { task?: Task; error?: string };
      if (!response.ok || !data.task) throw new Error(data.error || "Aufgabe konnte nicht aktualisiert werden");
      setTasks((current) => current.map((item) => item.id === task.id ? data.task as Task : item));
    } catch (requestError) {
      setTasks((current) => current.map((item) => item.id === task.id ? task : item));
      setError(requestError instanceof Error ? requestError.message : "Aufgabe konnte nicht aktualisiert werden");
    } finally {
      setSavingTask(null);
    }
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!taskDraft.title.trim() || creatingTask) return;
    setCreatingTask(true);
    setError("");
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...taskDraft, projectId }),
      });
      const data = await response.json() as { task?: Task; error?: string };
      if (!response.ok || !data.task) throw new Error(data.error || "Aufgabe konnte nicht erstellt werden");
      setTasks((current) => [data.task as Task, ...current]);
      setTaskDraft({ title: "", priority: "Mittel", groupLabel: "Heute", dueLabel: "Heute" });
      showNotice("Aufgabe wurde gespeichert.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Aufgabe konnte nicht erstellt werden");
    } finally {
      setCreatingTask(false);
    }
  }

  async function createNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!noteDraft.title.trim() || !noteDraft.content.trim() || creatingNote) return;
    setCreatingNote(true);
    setError("");
    try {
      const response = await fetch("/api/project-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...noteDraft, projectId }),
      });
      const data = await response.json() as { note?: ProjectNote; error?: string };
      if (!response.ok || !data.note) throw new Error(data.error || "Notiz konnte nicht erstellt werden");
      setNotes((current) => [data.note as ProjectNote, ...current]);
      setNoteDraft({ title: "", content: "" });
      showNotice("Notiz wurde im Projekt gespeichert.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Notiz konnte nicht erstellt werden");
    } finally {
      setCreatingNote(false);
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settingsDraft || savingSettings) return;
    setSavingSettings(true);
    setError("");
    try {
      const response = await fetch("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: projectId, ...settingsDraft }),
      });
      const data = await response.json() as { project?: Project; error?: string };
      if (!response.ok || !data.project) throw new Error(data.error || "Einstellungen konnten nicht gespeichert werden");
      setProject(data.project);
      setSettingsDraft({
        name: data.project.name,
        area: data.project.area,
        status: data.project.status,
        progress: data.project.progress,
        nextStep: data.project.nextStep,
        dueLabel: data.project.dueLabel,
        tone: data.project.tone,
      });
      showNotice("Projekteinstellungen wurden gespeichert.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Einstellungen konnten nicht gespeichert werden");
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <NexusShell active="projects">
      <div className="project-workspace-page">
        {loading && <div className="project-loading"><RotateCcw className="spinner-icon" size={26} /><strong>Projekt wird geöffnet</strong></div>}
        {!loading && error && !project && (
          <div className="project-loading"><FolderKanban size={28} /><strong>Projekt nicht verfügbar</strong><p>{error}</p><a href="/projects"><ArrowLeft size={15} />Zurück zu Projekte</a></div>
        )}
        {project && settingsDraft && (
          <>
            <div className="project-detail-breadcrumb"><a href="/">NEXUS</a><ChevronRight size={12} /><a href="/projects">Projekte</a><ChevronRight size={12} /><span>{project.name}</span></div>
            <header className={`project-detail-hero project-${project.tone}`}>
              <div className="project-detail-mark"><FolderKanban size={26} /></div>
              <div className="project-detail-copy"><div><span>{project.area}</span><i className={`status-pill status-${project.status.toLowerCase()}`}>{project.status}</i></div><h1>{project.name}</h1><p><Target size={14} />{project.nextStep}</p></div>
              <div className="project-detail-progress"><strong>{project.progress}%</strong><span>Fortschritt</span><div><i style={{ width: `${project.progress}%` }} /></div></div>
            </header>

            <nav className="project-tabs" aria-label="Projektmenü">
              {tabs.map((item) => <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}><item.icon size={16} />{item.label}</button>)}
            </nav>

            {error && <div className="project-message error">{error}</div>}

            {tab === "overview" && (
              <div className="project-overview-grid">
                <section className="project-overview-main">
                  <article className="project-panel next-action-panel"><div className="project-panel-heading"><span><Sparkles size={17} /></span><div><p className="eyebrow">NÄCHSTE AKTION</p><h2>Was jetzt weiterführt</h2></div></div><strong>{project.nextStep}</strong><p>Dieser Schritt ist der aktuelle Fokus des Projekts. Passe ihn jederzeit in den Einstellungen an.</p><button onClick={() => setTab("tasks")}><Plus size={15} />Aufgabe dazu anlegen</button></article>
                  <article className="project-panel"><div className="project-panel-heading"><span><ListTodo size={17} /></span><div><p className="eyebrow">AUFGABEN</p><h2>Projektfortschritt</h2></div><button onClick={() => setTab("tasks")}>Alle öffnen <ChevronRight size={14} /></button></div><div className="project-task-preview">{tasks.slice(0, 5).map((task) => <button key={task.id} onClick={() => toggleTask(task)} className={task.completed ? "completed" : ""}>{task.completed ? <CheckCircle2 size={17} /> : <Circle size={17} />}<span><strong>{task.title}</strong><small>{task.priority} · {task.dueLabel}</small></span></button>)}{tasks.length === 0 && <p>Noch keine Aufgaben in diesem Projekt.</p>}</div></article>
                  <article className="project-panel"><div className="project-panel-heading"><span><FileText size={17} /></span><div><p className="eyebrow">NOTIZEN</p><h2>Letzte Gedanken & Entscheidungen</h2></div><button onClick={() => setTab("notes")}>Alle öffnen <ChevronRight size={14} /></button></div><div className="project-note-preview">{notes.slice(0, 3).map((note) => <div key={note.id}><strong>{note.title}</strong><p>{note.content}</p><small>{displayTime(note.updatedAt)}</small></div>)}{notes.length === 0 && <p>Noch keine Projektnotizen vorhanden.</p>}</div></article>
                </section>
                <aside className="project-overview-side">
                  <article className="project-panel project-facts"><h2>Projektinfo</h2><div><span>Status</span><strong>{project.status}</strong></div><div><span>Bereich</span><strong>{project.area}</strong></div><div><span>Zieltermin</span><strong>{project.dueLabel}</strong></div><div><span>Letzte Änderung</span><strong>{displayTime(project.updatedAt)}</strong></div></article>
                  <article className="project-panel project-health"><h2>Arbeitsstand</h2><div><span><ListTodo size={16} />Offen</span><strong>{openTasks}</strong></div><div><span><CheckCircle2 size={16} />Erledigt</span><strong>{completedTasks}</strong></div><div><span><FileText size={16} />Notizen</span><strong>{notes.length}</strong></div></article>
                </aside>
              </div>
            )}

            {tab === "tasks" && (
              <div className="project-tab-grid">
                <section className="project-panel project-task-manager"><div className="project-section-title"><div><p className="eyebrow">PROJEKT-AUFGABEN</p><h2>Konkrete nächste Schritte</h2></div><span>{openTasks} offen · {completedTasks} erledigt</span></div><div className="project-task-list">{tasks.map((task) => <div key={task.id} className={task.completed ? "completed" : ""}><button onClick={() => toggleTask(task)} disabled={savingTask === task.id}>{task.completed ? <Check size={14} /> : null}</button><span><strong>{task.title}</strong><small>{task.groupLabel} · {task.priority}</small></span><time>{task.dueLabel}</time></div>)}{tasks.length === 0 && <p className="project-empty-copy">Beginne mit dem ersten klaren nächsten Schritt.</p>}</div></section>
                <form className="project-panel project-create-form" onSubmit={createTask}><div><p className="eyebrow">NEU</p><h2>Aufgabe hinzufügen</h2></div><label>Titel<input value={taskDraft.title} onChange={(event) => setTaskDraft({ ...taskDraft, title: event.target.value })} placeholder="Was ist konkret zu tun?" maxLength={160} required /></label><div className="project-form-row"><label>Priorität<select value={taskDraft.priority} onChange={(event) => setTaskDraft({ ...taskDraft, priority: event.target.value })}><option>Hoch</option><option>Mittel</option><option>Niedrig</option></select></label><label>Zeitraum<select value={taskDraft.groupLabel} onChange={(event) => setTaskDraft({ ...taskDraft, groupLabel: event.target.value })}><option>Heute</option><option>Diese Woche</option><option>Wartet</option></select></label></div><label>Termin<input value={taskDraft.dueLabel} onChange={(event) => setTaskDraft({ ...taskDraft, dueLabel: event.target.value })} maxLength={80} /></label><button className="primary-button" disabled={creatingTask}><Plus size={16} />{creatingTask ? "Wird gespeichert …" : "Aufgabe speichern"}</button></form>
              </div>
            )}

            {tab === "notes" && (
              <div className="project-tab-grid notes-tab-grid">
                <section className="project-notes-list"><div className="project-section-title"><div><p className="eyebrow">PROJEKTGEDÄCHTNIS</p><h2>Notizen & Entscheidungen</h2></div><span>{notes.length} Einträge</span></div>{notes.map((note) => <article className="project-panel" key={note.id}><header><div><FileText size={16} /><strong>{note.title}</strong></div><time>{displayTime(note.updatedAt)}</time></header><p>{note.content}</p></article>)}{notes.length === 0 && <div className="project-panel project-empty-copy">Hier kannst du Kontext, Entscheidungen, Ideen und Ergebnisse dauerhaft am Projekt speichern.</div>}</section>
                <form className="project-panel project-create-form note-form" onSubmit={createNote}><div><p className="eyebrow">NEUE NOTIZ</p><h2>Gedanken festhalten</h2></div><label>Titel<input value={noteDraft.title} onChange={(event) => setNoteDraft({ ...noteDraft, title: event.target.value })} placeholder="Kurzer, klarer Titel" maxLength={120} required /></label><label>Inhalt<textarea value={noteDraft.content} onChange={(event) => setNoteDraft({ ...noteDraft, content: event.target.value })} placeholder="Entscheidung, Idee, Ergebnis oder wichtiger Kontext …" maxLength={5000} required /></label><button className="primary-button" disabled={creatingNote}><Save size={16} />{creatingNote ? "Wird gespeichert …" : "Notiz speichern"}</button></form>
              </div>
            )}

            {tab === "settings" && (
              <form className="project-settings-grid" onSubmit={saveSettings}>
                <section className="project-panel project-settings-main"><div className="project-section-title"><div><p className="eyebrow">GRUNDLAGE</p><h2>Projektdetails</h2></div><Settings size={18} /></div><div className="project-form-row"><label>Projektname<input value={settingsDraft.name} onChange={(event) => setSettingsDraft({ ...settingsDraft, name: event.target.value })} maxLength={120} required /></label><label>Bereich<input value={settingsDraft.area} onChange={(event) => setSettingsDraft({ ...settingsDraft, area: event.target.value })} maxLength={80} required /></label></div><div className="project-form-row"><label>Status<select value={settingsDraft.status} onChange={(event) => setSettingsDraft({ ...settingsDraft, status: event.target.value })}><option>Aktiv</option><option>Planung</option><option>Pausiert</option><option>Abgeschlossen</option></select></label><label>Zieltermin<input value={settingsDraft.dueLabel} onChange={(event) => setSettingsDraft({ ...settingsDraft, dueLabel: event.target.value })} maxLength={80} required /></label></div><label>Nächster klarer Schritt<textarea value={settingsDraft.nextStep} onChange={(event) => setSettingsDraft({ ...settingsDraft, nextStep: event.target.value })} maxLength={180} required /></label><div className="project-progress-setting"><label>Fortschritt <strong>{settingsDraft.progress}%</strong></label><input type="range" min="0" max="100" step="1" value={settingsDraft.progress} onChange={(event) => setSettingsDraft({ ...settingsDraft, progress: Number(event.target.value) })} /></div></section>
                <aside className="project-panel project-settings-side"><div><p className="eyebrow">DARSTELLUNG</p><h2>Projektfarbe</h2></div><div className="project-tone-picker">{["violet", "blue", "green", "orange"].map((tone) => <button type="button" key={tone} className={`tone-choice tone-${tone} ${settingsDraft.tone === tone ? "selected" : ""}`} onClick={() => setSettingsDraft({ ...settingsDraft, tone })}><i />{tone === "violet" ? "Violett" : tone === "blue" ? "Blau" : tone === "green" ? "Grün" : "Orange"}{settingsDraft.tone === tone && <Check size={14} />}</button>)}</div><div className="project-settings-hint"><CalendarDays size={17} /><p><strong>Automatisch gespeichert?</strong><span>Änderungen werden nach „Projekt speichern“ dauerhaft übernommen.</span></p></div><button className="primary-button" disabled={savingSettings}><Save size={16} />{savingSettings ? "Wird gespeichert …" : "Projekt speichern"}</button></aside>
              </form>
            )}
          </>
        )}
      </div>
      {notice && <div className="toast"><Check size={16} />{notice}</div>}
    </NexusShell>
  );
}

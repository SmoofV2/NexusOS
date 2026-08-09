"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Breadcrumbs must use the same reliable full document navigation as the sidebar. */

import {
  Activity,
  Archive,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Boxes,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Cloud,
  Database,
  FileUp,
  FileText,
  Filter,
  FolderKanban,
  Gauge,
  Goal,
  HardDrive,
  History,
  Inbox,
  KanbanSquare,
  Layers3,
  LayoutList,
  Lightbulb,
  Link2,
  ListChecks,
  ListTodo,
  LockKeyhole,
  Mic2,
  MoreHorizontal,
  PackageCheck,
  Plus,
  RotateCcw,
  Save,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Sparkles,
  Tag,
  Target,
  TimerReset,
  TrendingUp,
  WalletCards,
  Zap,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { openNexusCapture, type CaptureType } from "./CaptureCenter";
import { NexusShell, type SectionId } from "./NexusShell";

type View = "board" | "list" | "roadmap" | "focus" | "all" | "calendar";

type CounterEvent = {
  id: string;
  action: string;
  delta: number;
  valueCents: number;
  source: string;
  note: string | null;
  occurredAt: string;
};

type PfandCounter = {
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
  sync: {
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
};

type ProjectRecord = {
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

type TaskRecord = {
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

type KnowledgeRecord = {
  id: string;
  type: string;
  title: string;
  area: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
};

type ReviewSession = {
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

const pageConfig = {
  projects: {
    eyebrow: "WORK HUB",
    title: "Projekte",
    description: "Alle Vorhaben mit Status, Fortschritt und dem jeweils nächsten klaren Schritt.",
    icon: FolderKanban,
  },
  tasks: {
    eyebrow: "TASK HUB",
    title: "Aufgaben",
    description: "Konkrete nächste Schritte — nach Fokus, Termin und Projekt geordnet.",
    icon: ListTodo,
  },
  counter: {
    eyebrow: "COUNTER CENTER",
    title: "Counter",
    description: "Dinge zählen, ihren Wert ermitteln und jede Änderung nachvollziehbar speichern.",
    icon: Gauge,
  },
  knowledge: {
    eyebrow: "KNOWLEDGE HUB",
    title: "Wissen",
    description: "Notizen, Entscheidungen, Ideen und Referenzen als langfristiges zweites Gedächtnis.",
    icon: BookOpen,
  },
  finance: {
    eyebrow: "FINANCE HUB",
    title: "Finanzen",
    description: "Werte, Budgets und Ziele auf einen Blick — ohne Counter mit Sparprojekten zu vermischen.",
    icon: WalletCards,
  },
  review: {
    eyebrow: "REVIEW HUB",
    title: "Review",
    description: "Ein klarer Rhythmus zum Sammeln, Entscheiden und Planen statt bloßer Statuskontrolle.",
    icon: TimerReset,
  },
  systems: {
    eyebrow: "SYSTEMS HUB",
    title: "Systeme",
    description: "Integrationen, Datenquellen, Automationen und technische Gesundheit zentral verwalten.",
    icon: Boxes,
  },
  settings: {
    eyebrow: "NEXUS CONTROL",
    title: "Einstellungen",
    description: "Darstellung, Datenquellen, Sicherheit und persönliche Standards für dein System.",
    icon: Settings,
  },
} as const;

const systemRows = [
  { name: "NEXUS Web App", kind: "Core", status: "Online", detail: "Private Site · V3", icon: Zap },
  { name: "NEXUS D1", kind: "Database", status: "Online", detail: "Projekte, Aufgaben, Wissen & Counter", icon: Database },
  { name: "Automation Center", kind: "Workflow", status: "Online", detail: "Regeln, Testläufe und Ereignisse", icon: Bot },
  { name: "NEXUS Kalender", kind: "Planning", status: "Online", detail: "Exakte Termine und ICS-Export", icon: CalendarDays },
  { name: "Notion V2", kind: "Legacy", status: "Verbunden", detail: "Vorlage und Übergangsquelle", icon: Layers3 },
  { name: "Apple Kurzbefehle", kind: "Automation", status: "Verbunden", detail: "Pfand dazu · bestehender Sprachbefehl", icon: Bot },
  { name: "Data Jar", kind: "Counter", status: "Verbunden", detail: "Führende Quelle · bestätigter Rückkanal über Pfand Log", icon: Cloud },
  { name: "Home Server", kind: "Hosting", status: "Geplant", detail: "Spätere Selbstverwaltung", icon: Server },
];

function money(cents: number, currency = "PLN") {
  return new Intl.NumberFormat("de-DE", { style: "currency", currency }).format(cents / 100);
}

function eventTime(value: string) {
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function localWeekKey(date = new Date()) {
  const localDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = localDate.getUTCDay() || 7;
  localDate.setUTCDate(localDate.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(localDate.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((localDate.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${localDate.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function weekLabel(periodKey: string) {
  const [year, week] = periodKey.split("-W");
  return `KW ${Number(week)} · ${year}`;
}

function PageIntro({ section, action }: { section: keyof typeof pageConfig; action?: { label: string; type: CaptureType } }) {
  const config = pageConfig[section];
  const Icon = config.icon;
  return (
    <>
      <div className="module-breadcrumb"><a href="/">NEXUS</a><ChevronRight size={12} /><span>{config.title}</span></div>
      <header className="module-hero">
        <div className="module-title-group">
          <span className="module-page-icon"><Icon size={24} /></span>
          <div><p className="eyebrow">{config.eyebrow}</p><h1>{config.title}</h1><p>{config.description}</p></div>
        </div>
        {action && <button className="primary-button module-primary" onClick={() => openNexusCapture(action.type)}><Plus size={17} />{action.label}</button>}
      </header>
    </>
  );
}

function StatStrip({ items }: { items: Array<{ label: string; value: string; detail: string; icon: typeof Activity; tone?: string }> }) {
  return (
    <section className="module-stat-strip">
      {items.map((item) => (
        <article key={item.label} className={item.tone ? `stat-${item.tone}` : ""}>
          <span><item.icon size={17} /></span>
          <div><small>{item.label}</small><strong>{item.value}</strong><p>{item.detail}</p></div>
        </article>
      ))}
    </section>
  );
}

function ProjectsPage() {
  const [view, setView] = useState<View>("board");
  const [projectItems, setProjectItems] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/projects")
      .then(async (response) => {
        const data = await response.json() as { projects?: ProjectRecord[]; error?: string };
        if (!response.ok || !data.projects) throw new Error(data.error || "Projekte nicht verfügbar");
        if (!cancelled) setProjectItems(data.projects);
      })
      .catch((requestError) => !cancelled && setError(requestError instanceof Error ? requestError.message : "Projekte nicht verfügbar"))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  const active = projectItems.filter((project) => project.status === "Aktiv");
  const planning = projectItems.filter((project) => project.status === "Planung");
  const paused = projectItems.filter((project) => project.status === "Pausiert");
  const average = projectItems.length
    ? Math.round(projectItems.reduce((sum, project) => sum + project.progress, 0) / projectItems.length)
    : 0;

  return (
    <>
      <PageIntro section="projects" action={{ label: "Projekt", type: "project" }} />
      <StatStrip items={[
        { label: "Aktiv", value: `${active.length}`, detail: "Mit nächstem Schritt", icon: Target },
        { label: "Planung", value: `${planning.length}`, detail: "Noch ohne Start", icon: CalendarDays },
        { label: "Pausiert", value: `${paused.length}`, detail: "Bewusst geparkt", icon: Archive },
        { label: "Ø Fortschritt", value: `${average}%`, detail: "Über alle Projekte", icon: TrendingUp },
      ]} />
      <div className="module-toolbar">
        <div className="view-switcher">
          <button className={view === "board" ? "active" : ""} onClick={() => setView("board")}><KanbanSquare size={15} />Board</button>
          <button className={view === "list" ? "active" : ""} onClick={() => setView("list")}><LayoutList size={15} />Liste</button>
          <button className={view === "roadmap" ? "active" : ""} onClick={() => setView("roadmap")}><Calendar size={15} />Roadmap</button>
        </div>
        <div className="toolbar-actions"><button><Filter size={14} />Filter</button><button><Search size={14} />Suchen</button><button><MoreHorizontal size={15} /></button></div>
      </div>

      {loading && <div className="module-empty large"><RotateCcw className="spinner-icon" size={24} /><strong>Projekte werden geladen</strong></div>}
      {error && <div className="module-empty large"><Archive size={24} /><strong>Projekte nicht verfügbar</strong><p>{error}</p></div>}

      {!loading && !error && view === "board" && (
        <section className="project-board-full">
          {[{ title: "Aktiv", items: active, tone: "green" }, { title: "Planung", items: planning, tone: "blue" }, { title: "Pausiert", items: paused, tone: "orange" }].map((column) => (
            <div className="board-column" key={column.title}>
              <div className="board-column-head"><span className={`column-dot ${column.tone}`} /> <strong>{column.title}</strong><small>{column.items.length}</small><button onClick={() => openNexusCapture("project")} aria-label={`Projekt in ${column.title} anlegen`}><Plus size={14} /></button></div>
              <div className="board-cards">
                {column.items.map((project) => (
                  <a className={`module-project-card project-${project.tone}`} href={`/projects/${project.id}`} key={project.id}>
                    <div><span>{project.area}</span><i className="project-open-label">Öffnen <ChevronRight size={13} /></i></div>
                    <h3>{project.name}</h3>
                    <p><Target size={13} />{project.nextStep}</p>
                    <div className="module-progress"><i style={{ width: `${project.progress}%` }} /></div>
                    <footer><span>{project.progress}%</span><small><Clock3 size={11} />{project.dueLabel}</small></footer>
                  </a>
                ))}
                <button className="board-add" onClick={() => openNexusCapture("project")}><Plus size={15} />Projekt hinzufügen</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {!loading && !error && view === "list" && (
        <section className="module-table-card">
          <div className="module-table-head project-table"><span>Projekt</span><span>Bereich</span><span>Status</span><span>Fortschritt</span><span>Nächster Schritt</span></div>
          {projectItems.map((project) => (
            <a className="module-table-row project-table project-link-row" href={`/projects/${project.id}`} key={project.id}><strong>{project.name}</strong><span>{project.area}</span><span><i className={`status-pill status-${project.status.toLowerCase()}`}>{project.status}</i></span><span>{project.progress}%</span><span>{project.nextStep}<ChevronRight size={13} /></span></a>
          ))}
        </section>
      )}

      {!loading && !error && view === "roadmap" && (
        <section className="roadmap-view">
          <div className="roadmap-months"><span>August</span><span>September</span><span>Oktober</span></div>
          {projectItems.map((project, index) => (
            <div className="roadmap-row" key={project.id}><a href={`/projects/${project.id}`}><strong>{project.name}</strong><ChevronRight size={12} /></a><div><i className={`roadmap-bar road-${project.tone}`} style={{ left: `${index * 11}%`, width: `${26 + project.progress / 3}%` }}>{project.progress}%</i></div></div>
          ))}
        </section>
      )}
    </>
  );
}

function TasksPage() {
  const [view, setView] = useState<View>("focus");
  const [taskItems, setTaskItems] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/tasks")
      .then(async (response) => {
        const data = await response.json() as { tasks?: TaskRecord[]; error?: string };
        if (!response.ok || !data.tasks) throw new Error(data.error || "Aufgaben nicht verfügbar");
        if (!cancelled) setTaskItems(data.tasks);
      })
      .catch((requestError) => !cancelled && setError(requestError instanceof Error ? requestError.message : "Aufgaben nicht verfügbar"))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  async function toggleTask(task: TaskRecord) {
    if (saving.includes(task.id)) return;
    const completed = !task.completed;
    setSaving((current) => [...current, task.id]);
    setTaskItems((current) => current.map((item) => item.id === task.id ? { ...item, completed } : item));
    setError("");
    try {
      const response = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, completed }),
      });
      const data = await response.json() as { task?: TaskRecord; error?: string };
      if (!response.ok || !data.task) throw new Error(data.error || "Aufgabe konnte nicht aktualisiert werden");
      setTaskItems((current) => current.map((item) => item.id === task.id ? data.task as TaskRecord : item));
    } catch (requestError) {
      setTaskItems((current) => current.map((item) => item.id === task.id ? task : item));
      setError(requestError instanceof Error ? requestError.message : "Aufgabe konnte nicht aktualisiert werden");
    } finally {
      setSaving((current) => current.filter((id) => id !== task.id));
    }
  }

  const completedCount = taskItems.filter((task) => task.completed).length;
  const groupCount = (group: string) => taskItems.filter((task) => task.groupLabel === group && !task.completed).length;

  return (
    <>
      <PageIntro section="tasks" action={{ label: "Aufgabe", type: "task" }} />
      <StatStrip items={[
        { label: "Heute", value: `${groupCount("Heute")}`, detail: "Aktuelle nächste Schritte", icon: Target, tone: "accent" },
        { label: "Diese Woche", value: `${groupCount("Diese Woche")}`, detail: "Danach einplanen", icon: CalendarDays },
        { label: "Wartet", value: `${groupCount("Wartet")}`, detail: "Kein aktiver Block", icon: Clock3 },
        { label: "Erledigt", value: `${completedCount}`, detail: "Dauerhaft gespeichert", icon: CheckCircle2, tone: "green" },
      ]} />
      <div className="module-toolbar">
        <div className="view-switcher">
          <button className={view === "focus" ? "active" : ""} onClick={() => setView("focus")}><Target size={15} />Fokus</button>
          <button className={view === "all" ? "active" : ""} onClick={() => setView("all")}><ListChecks size={15} />Alle</button>
          <button className={view === "calendar" ? "active" : ""} onClick={() => setView("calendar")}><Calendar size={15} />Kalender</button>
        </div>
        <div className="toolbar-actions"><button><Filter size={14} />Filter</button><button><MoreHorizontal size={15} /></button></div>
      </div>

      {loading && <div className="module-empty large"><RotateCcw className="spinner-icon" size={24} /><strong>Aufgaben werden geladen</strong></div>}
      {error && <p className="module-hint module-error"><ShieldCheck size={14} />{error}</p>}

      {!loading && view !== "calendar" ? (
        <section className="tasks-workspace">
          <div className="task-groups">
            {(view === "focus" ? ["Heute", "Diese Woche"] : ["Heute", "Diese Woche", "Wartet"]).map((group) => (
              <article className="task-group-card" key={group}>
                <header><span className={`task-group-dot group-${group.replace(" ", "-").toLowerCase()}`} /><strong>{group}</strong><small>{taskItems.filter((task) => task.groupLabel === group).length}</small><button onClick={() => openNexusCapture("task")} aria-label={`Aufgabe für ${group} anlegen`}><Plus size={14} /></button></header>
                {taskItems.filter((task) => task.groupLabel === group).map((task) => (
                  <div className={task.completed ? "full-task-row completed" : "full-task-row"} key={task.id}>
                    <button className="full-task-check" disabled={saving.includes(task.id)} onClick={() => toggleTask(task)} aria-label={`${task.title} als ${task.completed ? "offen" : "erledigt"} markieren`}>{task.completed && <Check size={12} />}</button>
                    <span><strong>{task.title}</strong><small>{task.projectName}</small></span>
                    <i className={`priority priority-${task.priority.toLowerCase()}`}>{task.priority}</i>
                    <time>{task.dueLabel}</time>
                    <button className="task-more"><MoreHorizontal size={15} /></button>
                  </div>
                ))}
              </article>
            ))}
          </div>
          <aside className="task-focus-side">
            <p className="eyebrow">FOKUSREGEL</p><h3>Nur der nächste Schritt zählt.</h3><p>Aufgaben gehören zu einem Projekt oder einem Bereich. Alles andere landet zuerst im Capture Center.</p>
            <div className="focus-rule"><Target size={18} /><span><strong>Heute maximal 3</strong><small>Aktuell sind {groupCount("Heute")} offen</small></span></div>
            <div className="focus-rule"><Inbox size={18} /><span><strong>Inbox auf null</strong><small>Capture täglich sortieren</small></span></div>
          </aside>
        </section>
      ) : !loading ? (
        <section className="task-calendar">
          {["Mo 10", "Di 11", "Mi 12", "Do 13", "Fr 14", "Sa 15", "So 16"].map((day, index) => <div key={day}><strong>{day}</strong>{index === 1 && <span>NEXUS Seiten</span>}{index === 3 && <span>Shortcut API</span>}{index === 4 && <span>Weekly Review</span>}</div>)}
        </section>
      ) : null}
      <p className="module-hint"><ShieldCheck size={14} />Neue Aufgaben und ihr Erledigt-Status werden jetzt dauerhaft in NEXUS gespeichert.</p>
    </>
  );
}

function CounterPage() {
  const [counter, setCounter] = useState<PfandCounter | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/counters/pfand");
        const data = (await response.json()) as { counter?: PfandCounter; error?: string };
        if (!response.ok || !data.counter) throw new Error(data.error || "Counter nicht verfügbar");
        if (!cancelled) { setCounter(data.counter); setError(""); }
      } catch (requestError) {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : "Counter nicht verfügbar");
      }
    }
    void load();
    const handleFocus = () => { void load(); };
    window.addEventListener("focus", handleFocus);
    return () => { cancelled = true; window.removeEventListener("focus", handleFocus); };
  }, []);

  const total = useMemo(() => (counter?.currentCount ?? 17) * (counter?.unitValueCents ?? 50), [counter]);

  async function refresh() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/counters/pfand");
      const data = (await response.json()) as { counter?: PfandCounter; error?: string };
      if (!response.ok || !data.counter) throw new Error(data.error || "Abgleich fehlgeschlagen");
      setCounter(data.counter); setNotice(data.counter.sync.verified ? `Verbindung bestätigt: ${data.counter.currentCount} Flaschen in Data Jar und NEXUS.` : data.counter.sync.message); window.setTimeout(() => setNotice(""), 2600);
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Abgleich fehlgeschlagen"); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageIntro section="counter" />
      <section className="counter-page-grid">
        <article className="counter-focus-card">
          <div className="counter-focus-top"><span className="counter-bottle-large"><i /></span><div><p>PFAND · AKTIV</p><strong>{counter?.currentCount ?? 17}</strong><span>{counter?.unitLabel ?? "Flaschen"}</span></div></div>
          <div className="counter-money"><span><small>Gesamtwert</small><strong>{money(total, counter?.currency)}</strong></span><span><small>Wert je Einheit</small><strong>{money(counter?.unitValueCents ?? 50, counter?.currency)}</strong></span></div>
          <div className="counter-page-actions"><button onClick={refresh} disabled={busy}>{busy ? <RotateCcw className="spinner-icon" size={18} /> : <RotateCcw size={18} />}Abgleichen</button><a href="shortcuts://run-shortcut?name=Pfand%20dazu"><Mic2 size={18} />„Pfand dazu“ starten</a></div>
          {error && <p className="counter-page-error">{error}</p>}
          <div className="counter-truth"><Database size={16} /><span><strong>Data Jar · {counter?.sync.verified ? "Verbunden" : counter?.sync.status ?? "Wartet"}</strong><small>{counter?.sync.verified ? `${counter.sync.externalCount} Flaschen bestätigt · Data Jar und NEXUS stimmen überein.` : counter?.sync.message ?? "Der erste automatische Abgleich steht noch aus."}</small></span></div>
        </article>
        <article className="counter-siri-card">
          <span><Mic2 size={22} /></span><p className="eyebrow">SPRACHBEFEHL</p><h3>„Pfand dazu“</h3><p>Data Jar wird zuerst aktualisiert und danach erneut gelesen. Nur dieser bestätigte Gesamtstand wird über den Pfand-Log an NEXUS übertragen.</p>
          <div><i className={`connection ${counter?.sync.verified ? "ready" : "sync"}`} /><span><strong>{counter?.sync.verified ? "Verbindung bestätigt" : "Abgleich prüfen"}</strong><small>{counter?.sync.verified ? `${counter.sync.externalCount} Flaschen · zuletzt ${eventTime(counter.sync.lastSuccessAt ?? counter.updatedAt)}` : "Noch kein erfolgreicher Abgleich"}</small></span></div>
        </article>
      </section>

      <StatStrip items={[
        { label: "Flaschen", value: `${counter?.currentCount ?? 17}`, detail: "Aktueller Stand", icon: PackageCheck, tone: "accent" },
        { label: "Pfandwert", value: money(total, counter?.currency), detail: "Automatisch berechnet", icon: CircleDollarSign },
        { label: "Ereignisse", value: `${counter?.events.length ?? 0}`, detail: "Letzte 12 geladen", icon: Activity },
        { label: "Quelle", value: "Data Jar", detail: counter?.sync.verified ? "Verbindung bestätigt" : "Abgleich prüfen", icon: Cloud },
      ]} />

      <section className="counter-detail-grid">
        <article className="module-table-card counter-log-card">
          <div className="module-card-title"><div><p className="eyebrow">VERLAUF</p><h2>Änderungen</h2></div><button><Filter size={14} />Filter</button></div>
          {counter?.events.length ? counter.events.map((event) => (
            <div className="counter-log-row" key={event.id}><span className={event.delta > 0 ? "log-plus" : "log-minus"}>{event.delta > 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}</span><span><strong>{event.action === "Added" ? "Flasche hinzugefügt" : "Stand korrigiert"}</strong><small>{event.source} · {eventTime(event.occurredAt)}</small></span><b>{event.delta > 0 ? "+" : ""}{event.delta}</b><em>{money(event.valueCents, counter.currency)}</em></div>
          )) : <div className="module-empty"><Archive size={25} /><strong>Noch keine neuen Ereignisse</strong><p>Der übernommene Startstand beträgt 17 Flaschen.</p></div>}
        </article>
        <article className="counter-chart-card">
          <div className="module-card-title"><div><p className="eyebrow">WERTENTWICKLUNG</p><h2>Pfand wächst mit</h2></div><BarChart3 size={18} /></div>
          <div className="counter-bars">{[4,7,6,9,11,10,13,15,17].map((bar, index) => <i key={`${bar}-${index}`} style={{ height: `${bar * 5}%` }}><span>{bar}</span></i>)}</div>
          <div className="chart-labels"><span>Start</span><span>Heute</span></div>
        </article>
      </section>
      {notice && <div className="toast"><Check size={16} />{notice}</div>}
    </>
  );
}

function KnowledgePage() {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<KnowledgeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/knowledge")
      .then(async (response) => {
        const data = await response.json() as { items?: KnowledgeRecord[]; error?: string };
        if (!response.ok || !data.items) throw new Error(data.error || "Wissen nicht verfügbar");
        if (!cancelled) setItems(data.items);
      })
      .catch((requestError) => !cancelled && setError(requestError instanceof Error ? requestError.message : "Wissen nicht verfügbar"))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  const filtered = items.filter((item) => `${item.title} ${item.type} ${item.area} ${item.content}`.toLowerCase().includes(query.toLowerCase()));
  const pinned = items.find((item) => item.pinned);
  const areaCounts = Array.from(items.reduce((areas, item) => areas.set(item.area, (areas.get(item.area) ?? 0) + 1), new Map<string, number>())).slice(0, 4);
  const iconFor = (type: string) => type === "Entscheidung" ? CheckCircle2 : type === "Idee" ? Lightbulb : type === "Referenz" ? Link2 : type === "Konzept" ? Layers3 : FileText;

  return (
    <>
      <PageIntro section="knowledge" action={{ label: "Eintrag", type: "knowledge" }} />
      <section className="knowledge-layout">
        <div>
          <div className="knowledge-search"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Wissen, Entscheidungen und Ideen durchsuchen …" /></div>
          <div className="knowledge-type-grid">
            {[{ label: "Entscheidungen", type: "Entscheidung", icon: CheckCircle2 }, { label: "Ideen", type: "Idee", icon: Lightbulb }, { label: "Referenzen", type: "Referenz", icon: Link2 }, { label: "Notizen", type: "Notiz", icon: FileText }].map((entry) => <article key={entry.label}><span><entry.icon size={18} /></span><strong>{items.filter((item) => item.type === entry.type).length}</strong><p>{entry.label}</p></article>)}
          </div>
          <section className="module-table-card knowledge-list-card">
            <div className="module-card-title"><div><p className="eyebrow">BIBLIOTHEK</p><h2>Zuletzt bearbeitet</h2></div><button><Filter size={14} />Alle Typen</button></div>
            {loading && <div className="module-empty"><RotateCcw className="spinner-icon" size={24} /><strong>Wissen wird geladen</strong></div>}
            {!loading && filtered.map((item) => {
              const ItemIcon = iconFor(item.type);
              return <div className="knowledge-row" key={item.id}><span><ItemIcon size={17} /></span><span><strong>{item.title}</strong><small>{item.type}</small></span><i><Tag size={11} />{item.area}</i><time>{eventTime(item.updatedAt)}</time><button><MoreHorizontal size={15} /></button></div>;
            })}
            {!loading && !filtered.length && <div className="module-empty"><Search size={24} /><strong>Kein Treffer</strong><p>Versuche einen anderen Suchbegriff.</p></div>}
            {error && <p className="module-hint module-error"><ShieldCheck size={14} />{error}</p>}
          </section>
        </div>
        <aside className="knowledge-side">
          <article className="pinned-note"><span><Sparkles size={18} /></span><p className="eyebrow">ANGEHEFTET</p><h3>{pinned?.title ?? "NEXUS Prinzip"}</h3><blockquote>„{pinned?.content || "Ein Ort für jedes Ding — und ein klarer nächster Schritt für jedes aktive Projekt."}“</blockquote><small>{pinned?.type ?? "Systementscheidung"} · {pinned ? eventTime(pinned.updatedAt) : "Heute"}</small></article>
          <article className="knowledge-collections"><p className="eyebrow">SAMMLUNGEN</p><h3>Nach Bereich</h3>{areaCounts.map(([area, count]) => <div key={area}><span><FolderKanban size={14} />{area}</span><small>{count}</small></div>)}</article>
        </aside>
      </section>
    </>
  );
}

function FinancePage() {
  const [counter, setCounter] = useState<PfandCounter | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/counters/pfand")
      .then(async (response) => {
        const data = (await response.json()) as { counter?: PfandCounter };
        if (!response.ok || !data.counter) throw new Error("Counter nicht verfügbar");
        if (!cancelled) setCounter(data.counter);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const pfandValue = counter ? money(counter.currentCount * counter.unitValueCents, counter.currency) : "Wird geladen …";
  const pfandCalculation = counter
    ? `${counter.currentCount} ${counter.unitLabel} × ${money(counter.unitValueCents, counter.currency)}`
    : "Counter wird geladen";

  return (
    <>
      <PageIntro section="finance" />
      <div className="finance-callout"><ShieldCheck size={19} /><span><strong>Finanzen bleiben getrennt von Countern.</strong><small>Pfand liefert einen messbaren Wert, ist aber kein Sparprojekt. Deshalb erscheint es hier nur als Wertquelle.</small></span><a href="/counter">Counter öffnen <ChevronRight size={14} /></a></div>
      <StatStrip items={[
        { label: "Verbundene Konten", value: "0", detail: "Noch nicht eingerichtet", icon: WalletCards },
        { label: "Aktive Budgets", value: "0", detail: "Noch nicht eingerichtet", icon: CircleDollarSign },
        { label: "Messbarer Pfandwert", value: pfandValue, detail: "Live aus dem Counter", icon: PackageCheck, tone: "accent" },
        { label: "Sparziele", value: "0", detail: "Keine Daten übernommen", icon: Goal },
      ]} />
      <section className="finance-page-grid">
        <article className="module-table-card finance-source-card">
          <div className="module-card-title"><div><p className="eyebrow">WERTQUELLEN</p><h2>Was bereits messbar ist</h2></div><BarChart3 size={18} /></div>
          <div className="finance-source-row"><span><PackageCheck size={18} /></span><span><strong>Pfand</strong><small>{pfandCalculation}</small></span><b>{pfandValue}</b><i>Counter</i></div>
          <div className="finance-empty-row"><Plus size={16} /><span><strong>Weitere Wertquelle verbinden</strong><small>Konten und Budgets folgen nach Auswahl deiner Finanzstruktur.</small></span></div>
        </article>
        <article className="finance-logic-card"><p className="eyebrow">LOGIK</p><h2>Drei klare Ebenen</h2><div><span>01</span><p><strong>Erfassen</strong><small>Einnahmen und Ausgaben</small></p></div><div><span>02</span><p><strong>Verstehen</strong><small>Budget und Verlauf prüfen</small></p></div><div><span>03</span><p><strong>Entscheiden</strong><small>Nächste finanzielle Aktion</small></p></div></article>
      </section>
      <section className="module-table-card finance-database">
        <div className="module-card-title"><div><p className="eyebrow">FINANCE DATABASE</p><h2>Transaktionen und Budgets</h2></div><button><Plus size={14} />Ersten Eintrag vorbereiten</button></div>
        <div className="module-empty large"><WalletCards size={28} /><strong>Noch keine Finanzdaten verbunden</strong><p>Diese Seite erfindet keine Kontostände. In einer späteren Phase legen wir Währung, Konten, Kategorien und Importweg gemeinsam fest.</p></div>
      </section>
    </>
  );
}

function ReviewPage() {
  const [review, setReview] = useState<ReviewSession | null>(null);
  const [history, setHistory] = useState<ReviewSession[]>([]);
  const [projectItems, setProjectItems] = useState<ProjectRecord[]>([]);
  const [taskItems, setTaskItems] = useState<TaskRecord[]>([]);
  const [counter, setCounter] = useState<PfandCounter | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadReview() {
      try {
        const period = localWeekKey();
        const [reviewResponse, projectResponse, taskResponse, counterResponse] = await Promise.all([
          fetch(`/api/reviews?period=${encodeURIComponent(period)}`),
          fetch("/api/projects"),
          fetch("/api/tasks"),
          fetch("/api/counters/pfand"),
        ]);
        const reviewData = await reviewResponse.json() as { review?: ReviewSession; history?: ReviewSession[]; error?: string };
        const projectData = await projectResponse.json() as { projects?: ProjectRecord[]; error?: string };
        const taskData = await taskResponse.json() as { tasks?: TaskRecord[]; error?: string };
        const counterData = await counterResponse.json() as { counter?: PfandCounter; error?: string };
        if (!reviewResponse.ok || !reviewData.review) throw new Error(reviewData.error || "Review nicht verfügbar");
        if (!projectResponse.ok || !projectData.projects) throw new Error(projectData.error || "Projekte nicht verfügbar");
        if (!taskResponse.ok || !taskData.tasks) throw new Error(taskData.error || "Aufgaben nicht verfügbar");
        if (!cancelled) {
          setReview(reviewData.review);
          setHistory(reviewData.history ?? []);
          setProjectItems(projectData.projects);
          setTaskItems(taskData.tasks);
          if (counterResponse.ok && counterData.counter) setCounter(counterData.counter);
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : "Review nicht verfügbar");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadReview();
    return () => { cancelled = true; };
  }, []);

  const openTasks = taskItems.filter((task) => !task.completed);
  const todayTasks = openTasks.filter((task) => task.groupLabel === "Heute");
  const inboxTasks = openTasks.filter((task) => !task.projectId);
  const activeProjects = projectItems.filter((project) => project.status === "Aktiv");
  const percentage = review ? Math.round((review.completedSteps.length / 5) * 100) : 0;
  const completionReady = Boolean(review
    && review.completedSteps.length === 5
    && review.bottleneck.trim()
    && review.goals.every((goal) => goal.trim())
    && review.nextAction.trim());

  const steps = review ? [
    { id: "capture", title: "Sammeln", detail: inboxTasks.length ? `${inboxTasks.length} offene ${inboxTasks.length === 1 ? "Aufgabe wartet" : "Aufgaben warten"} in der Inbox` : "Inbox ist leer — neue Einfälle sind einsortiert", meta: "Inbox öffnen", href: "/tasks", icon: Inbox },
    { id: "tasks", title: "Aufgaben klären", detail: `${openTasks.length} offen · ${todayTasks.length} davon im heutigen Fokus`, meta: "Aufgaben prüfen", href: "/tasks", icon: ListChecks },
    { id: "projects", title: "Projekte prüfen", detail: `${activeProjects.length} aktiv · nächsten Schritt und Engpass kontrollieren`, meta: "Projekte öffnen", href: "/projects", icon: FolderKanban },
    { id: "values", title: "Werte kontrollieren", detail: counter ? `${counter.currentCount} ${counter.unitLabel} · ${money(counter.currentCount * counter.unitValueCents, counter.currency)}` : "Counter und Wertquellen kontrollieren", meta: "Counter öffnen", href: "/counter", icon: BarChart3 },
    { id: "plan", title: "Woche entscheiden", detail: "Engpass, drei Ergebnisse und ersten Schritt verbindlich festhalten", meta: "Entscheidungen rechts eintragen", href: "#review-decisions", icon: Target },
  ] : [];

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2400);
  }

  async function persist(nextReview: ReviewSession, message?: string) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextReview),
      });
      const data = await response.json() as { review?: ReviewSession; error?: string };
      if (!response.ok || !data.review) throw new Error(data.error || "Review konnte nicht gespeichert werden");
      setReview(data.review);
      if (message) showNotice(message);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Review konnte nicht gespeichert werden");
    } finally {
      setSaving(false);
    }
  }

  function toggleStep(stepId: string) {
    if (!review || saving) return;
    const completedSteps = review.completedSteps.includes(stepId)
      ? review.completedSteps.filter((id) => id !== stepId)
      : [...review.completedSteps, stepId];
    const nextReview = { ...review, status: "In Arbeit" as const, completedSteps };
    setReview(nextReview);
    void persist(nextReview);
  }

  function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!review) return;
    void persist({ ...review, status: "In Arbeit" }, "Review-Entwurf wurde gespeichert.");
  }

  function finishReview() {
    if (!review || !completionReady) return;
    void persist({ ...review, status: "Abgeschlossen" }, "Weekly Review ist abgeschlossen.");
  }

  return (
    <>
      <PageIntro section="review" action={{ label: "Erfassen", type: "task" }} />
      {loading && <div className="module-empty large"><RotateCcw className="spinner-icon" size={24} /><strong>Review-Zentrale wird vorbereitet</strong></div>}
      {!loading && error && !review && <div className="module-empty large"><ShieldCheck size={25} /><strong>Review nicht verfügbar</strong><p>{error}</p></div>}
      {review && (
        <>
          <div className="review-live-banner"><span><CalendarDays size={18} /></span><div><p className="eyebrow">AKTUELLE WOCHE</p><strong>{weekLabel(review.periodKey)}</strong><small>{review.status === "Abgeschlossen" ? `Abgeschlossen ${review.completedAt ? eventTime(review.completedAt) : ""}` : "Fortschritt wird dauerhaft in NEXUS gespeichert"}</small></div><i className={review.status === "Abgeschlossen" ? "complete" : "active"}>{review.status}</i></div>
          <StatStrip items={[
            { label: "Review", value: `${percentage}%`, detail: `${review.completedSteps.length} von 5 Schritten`, icon: CheckCircle2, tone: percentage === 100 ? "green" : "accent" },
            { label: "Heute offen", value: `${todayTasks.length}`, detail: "Fokus-Aufgaben", icon: ListChecks },
            { label: "Aktive Projekte", value: `${activeProjects.length}`, detail: "Mit nächstem Schritt", icon: FolderKanban },
            { label: "Inbox", value: `${inboxTasks.length}`, detail: inboxTasks.length ? "Noch zuzuordnen" : "Sauber", icon: Inbox },
          ]} />
          <section className="review-workspace-grid">
            <article className="review-run-card">
              <div className="module-card-title"><div><p className="eyebrow">LIVE-CHECKLISTE</p><h2>Von offen zu entschieden</h2></div><span>{percentage}%</span></div>
              <div className="review-run-progress"><i style={{ width: `${percentage}%` }} /></div>
              {steps.map((step, index) => <div className={review.completedSteps.includes(step.id) ? "review-step checked" : "review-step"} key={step.id}><button disabled={saving} onClick={() => toggleStep(step.id)} aria-label={`${step.title} ${review.completedSteps.includes(step.id) ? "als offen" : "als erledigt"} markieren`}>{review.completedSteps.includes(step.id) ? <Check size={14} /> : index + 1}</button><span><strong>{step.title}</strong><p>{step.detail}</p><a href={step.href}><step.icon size={11} />{step.meta}<ChevronRight size={11} /></a></span></div>)}
            </article>

            <form className="review-decision-card" id="review-decisions" onSubmit={saveDraft}>
              <div className="review-decision-head"><div><p className="eyebrow">WOCHENENTSCHEIDUNG</p><h2>Was jetzt wirklich zählt</h2></div><Target size={19} /></div>
              <label>Größter Engpass<textarea value={review.bottleneck} onChange={(event) => setReview({ ...review, bottleneck: event.target.value })} placeholder="Was hält dich oder das System gerade am stärksten auf?" maxLength={500} /></label>
              <fieldset><legend>Drei Ergebnisse für diese Woche</legend>{review.goals.map((goal, index) => <label key={index}><span>{index + 1}</span><input value={goal} onChange={(event) => { const goals = [...review.goals] as [string, string, string]; goals[index] = event.target.value; setReview({ ...review, goals }); }} placeholder={index === 0 ? "Wichtigstes Ergebnis" : index === 1 ? "Zweites Ergebnis" : "Drittes Ergebnis"} maxLength={240} /></label>)}</fieldset>
              <label>Erster konkreter Schritt<input value={review.nextAction} onChange={(event) => setReview({ ...review, nextAction: event.target.value })} placeholder="Was machst du als Nächstes?" maxLength={240} /></label>
              <label>Notizen <span>optional</span><textarea value={review.notes} onChange={(event) => setReview({ ...review, notes: event.target.value })} placeholder="Entscheidungen, Beobachtungen oder Kontext …" maxLength={3000} /></label>
              {error && <p className="review-form-error">{error}</p>}
              <div className="review-form-actions"><button className="review-save-secondary" disabled={saving}><Save size={15} />{saving ? "Speichert …" : "Entwurf speichern"}</button><button type="button" className="primary-button" disabled={saving || !completionReady} onClick={finishReview}><CheckCircle2 size={15} />Review abschließen</button></div>
              {!completionReady && <p className="review-completion-hint">Zum Abschließen: alle fünf Schritte, Engpass, drei Ergebnisse und ersten Schritt ausfüllen.</p>}
            </form>
          </section>

          <section className="review-bottom-grid">
            <article className="review-history-card"><div className="module-card-title"><div><p className="eyebrow">VERLAUF</p><h2>Frühere Weekly Reviews</h2></div><Archive size={17} /></div>{history.length ? history.map((item) => <div className="review-history-row" key={item.id}><span className={item.status === "Abgeschlossen" ? "done" : "open"}>{item.status === "Abgeschlossen" ? <Check size={12} /> : <Clock3 size={12} />}</span><div><strong>{weekLabel(item.periodKey)}</strong><small>{item.goals.filter(Boolean).length} Ziele · {item.completedSteps.length}/5 Schritte</small></div><time>{eventTime(item.updatedAt)}</time></div>) : <div className="module-empty"><TimerReset size={24} /><strong>Dies ist dein erster gespeicherter Review</strong><p>Ab nächster Woche entsteht hier dein Verlauf.</p></div>}</article>
            <article className="review-rhythm-card"><p className="eyebrow">RHYTHMUS</p><h3>Ein System, drei Flughöhen</h3><div><span>Täglich</span><strong>5 Min · Capture & Fokus</strong></div><div><span>Wöchentlich</span><strong>30 Min · Entscheiden</strong></div><div><span>Monatlich</span><strong>60 Min · Richtung prüfen</strong></div></article>
          </section>
          <p className="module-hint"><ShieldCheck size={14} />Review-Fortschritt und Entscheidungen werden dauerhaft gespeichert und in zukünftige NEXUS-Backups aufgenommen.</p>
        </>
      )}
      {notice && <div className="toast"><Check size={16} />{notice}</div>}
    </>
  );
}

function SystemsPage() {
  return (
    <>
      <PageIntro section="systems" />
      <nav className="system-submenu" aria-label="System-Untermenü"><a className="active" href="/systems" aria-current="page"><Database size={15} />Systemübersicht</a><a href="/notifications"><Bell size={15} />Mitteilungen</a><a href="/automations"><Bot size={15} />Automationen</a><a href="/import"><FileUp size={15} />Datenimport</a><a href="/changelog"><History size={15} />Changelog</a></nav>
      <StatStrip items={[
        { label: "Gesundheit", value: "98%", detail: "Alle Kerndienste stabil", icon: Activity, tone: "green" },
        { label: "Dauerhaft", value: "6", detail: "Inklusive Terminen", icon: Database },
        { label: "Übergang", value: "3", detail: "Notion, Shortcuts und Data Jar", icon: RotateCcw, tone: "accent" },
        { label: "Geplant", value: "1", detail: "Home Server", icon: Server },
      ]} />
      <section className="systems-layout">
        <article className="module-table-card systems-table-card">
          <div className="module-card-title"><div><p className="eyebrow">INTEGRATIONEN</p><h2>Dienste und Datenquellen</h2></div><button><Activity size={14} />Status prüfen</button></div>
          <div className="module-table-head systems-table"><span>System</span><span>Typ</span><span>Status</span><span>Aufgabe</span></div>
          {systemRows.map((system) => <div className="module-table-row systems-table" key={system.name}><span className="system-name"><i><system.icon size={15} /></i><strong>{system.name}</strong></span><span>{system.kind}</span><span><i className={`system-status system-${system.status.toLowerCase()}`}>{system.status}</i></span><span>{system.detail}</span></div>)}
        </article>
        <aside className="system-health-card"><div className="system-health-ring"><span><strong>99</strong><small>%</small></span></div><p className="eyebrow">SYSTEM HEALTH</p><h3>Stabil</h3><p>App, Datenkern und der bestätigte Data-Jar-Rückkanal reagieren normal.</p><div><span><i />App</span><strong>Online</strong></div><div><span><i />Datenkern</span><strong>Gesichert</strong></div><div><span><i />Shortcut</span><strong>Verbunden</strong></div></aside>
      </section>
      <section className="system-principles"><article><ShieldCheck size={19} /><span><strong>Private by default</strong><small>Die Site ist nur für dich freigegeben.</small></span></article><article><Database size={19} /><span><strong>Portables Datenmodell</strong><small>D1 jetzt, später auf Postgres übertragbar.</small></span></article><article><HardDrive size={19} /><span><strong>Home-Server-fähig</strong><small>Hosting bleibt als späterer Schritt geplant.</small></span></article></section>
    </>
  );
}

function SettingsPage() {
  return (
    <>
      <PageIntro section="settings" />
      <section className="settings-layout">
        <nav className="settings-nav"><strong>Einstellungen</strong><button className="active"><Sparkles size={15} />Darstellung</button><button><Database size={15} />Daten & Migration</button><button><Bot size={15} />Automationen</button><button><ShieldCheck size={15} />Sicherheit</button><button><Archive size={15} />Archiv & Backup</button></nav>
        <div className="settings-content">
          <article className="settings-card"><div><span><Sparkles size={18} /></span><p><strong>Darstellung</strong><small>Dein Farbschema wird direkt über die drei Punkte oben rechts gewählt und auf diesem Gerät gespeichert.</small></p></div><div className="settings-theme-preview"><i className="preview-violet" /><i className="preview-blue" /><i className="preview-green" /></div></article>
          <article className="settings-card"><div><span><Database size={18} /></span><p><strong>Datenquellen</strong><small>Klare Rollen statt unbemerkter Doppelpflege.</small></p></div><div className="settings-rows"><p><span><strong>NEXUS D1</strong><small>Projekte, Aufgaben, Wissen, Termine und Counter-Verlauf</small></span><i>Aktiv</i></p><p><span><strong>Data Jar</strong><small>Führender Pfandstand · automatisch über Notion abgeglichen</small></span><i>Synchron</i></p><p><span><strong>Notion V2</strong><small>Vorlage und Pfand-Synchronisationsbrücke</small></span><i>Verbunden</i></p></div></article>
          <article className="settings-card"><div><span><LockKeyhole size={18} /></span><p><strong>Privatsphäre</strong><small>NEXUS ist derzeit als private Site veröffentlicht.</small></p></div><div className="privacy-state"><ShieldCheck size={20} /><span><strong>Nur Marco</strong><small>Keine öffentliche Freigabe und keine Gruppen.</small></span></div></article>
          <article className="settings-card"><div><span><Archive size={18} /></span><p><strong>Backup & Wiederherstellung</strong><small>Vollständige Momentaufnahmen lassen sich im Backup-Center erstellen, prüfen und herunterladen.</small></p></div><a className="settings-secondary" href="/backups">Backup-Center öffnen</a></article>
        </div>
      </section>
    </>
  );
}

export function SectionWorkspace({ section }: { section: Exclude<SectionId, "overview" | "today" | "calendar" | "notifications" | "automations" | "changelog" | "backups"> }) {
  return (
    <NexusShell active={section}>
      <div className="module-page">
        {section === "projects" && <ProjectsPage />}
        {section === "tasks" && <TasksPage />}
        {section === "counter" && <CounterPage />}
        {section === "knowledge" && <KnowledgePage />}
        {section === "finance" && <FinancePage />}
        {section === "review" && <ReviewPage />}
        {section === "systems" && <SystemsPage />}
        {section === "settings" && <SettingsPage />}
      </div>
    </NexusShell>
  );
}

"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Breadcrumbs must use the same reliable full document navigation as the sidebar. */

import {
  Activity,
  Archive,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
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
  FileText,
  Filter,
  FolderKanban,
  Gauge,
  Goal,
  HardDrive,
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
import { useEffect, useMemo, useState } from "react";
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
  { name: "Notion V2", kind: "Legacy", status: "Verbunden", detail: "Vorlage und Übergangsquelle", icon: Layers3 },
  { name: "Apple Kurzbefehle", kind: "Automation", status: "Verbunden", detail: "Pfand dazu · bestehender Sprachbefehl", icon: Bot },
  { name: "Data Jar", kind: "Counter", status: "Synchron", detail: "Führende Quelle · Abgleich über Notion", icon: Cloud },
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
      setCounter(data.counter); setNotice(data.counter.sync.status === "Synchron" ? "Data Jar und NEXUS sind synchron" : data.counter.sync.message); window.setTimeout(() => setNotice(""), 2200);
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
          <div className="counter-truth"><Database size={16} /><span><strong>Data Jar · {counter?.sync.status ?? "Wartet"}</strong><small>{counter?.sync.message ?? "Der erste automatische Abgleich steht noch aus."}</small></span></div>
        </article>
        <article className="counter-siri-card">
          <span><Mic2 size={22} /></span><p className="eyebrow">SPRACHBEFEHL</p><h3>„Pfand dazu“</h3><p>Data Jar wird zuerst aktualisiert. Der bestehende Pfand-Log übermittelt danach den neuen Gesamtstand automatisch an NEXUS.</p>
          <div><i className={`connection ${counter?.sync.status === "Synchron" ? "ready" : "sync"}`} /><span><strong>{counter?.sync.status === "Synchron" ? "Verbunden" : "Abgleich prüfen"}</strong><small>{counter?.sync.lastSuccessAt ? `Zuletzt ${eventTime(counter.sync.lastSuccessAt)}` : "Noch kein erfolgreicher Abgleich"}</small></span></div>
        </article>
      </section>

      <StatStrip items={[
        { label: "Flaschen", value: `${counter?.currentCount ?? 17}`, detail: "Aktueller Stand", icon: PackageCheck, tone: "accent" },
        { label: "Pfandwert", value: money(total, counter?.currency), detail: "Automatisch berechnet", icon: CircleDollarSign },
        { label: "Ereignisse", value: `${counter?.events.length ?? 0}`, detail: "Letzte 12 geladen", icon: Activity },
        { label: "Quelle", value: "Data Jar", detail: counter?.sync.status === "Synchron" ? "Automatisch synchron" : "Abgleich prüfen", icon: Cloud },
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
  const [checked, setChecked] = useState<number[]>([]);
  const steps = [
    { title: "Sammeln", detail: "Capture und lose Gedanken an einen Ort bringen", meta: "Inbox · Wissen", icon: Inbox },
    { title: "Aufgaben klären", detail: "Offene Punkte prüfen und nächsten Schritt festlegen", meta: "Tasks · Fokus", icon: ListChecks },
    { title: "Projekte prüfen", detail: "Status, Engpass und nächsten Meilenstein aktualisieren", meta: "Projects · Roadmap", icon: FolderKanban },
    { title: "Werte kontrollieren", detail: "Counter und später Finanzen auf Veränderungen prüfen", meta: "Counter · Finance", icon: BarChart3 },
    { title: "Woche entscheiden", detail: "Drei Ergebnisse wählen, die wirklich zählen", meta: "Plan · Fokus", icon: Target },
  ];
  return (
    <>
      <PageIntro section="review" />
      <StatStrip items={[
        { label: "Weekly Review", value: "Freitag", detail: "18:00 Uhr", icon: CalendarDays, tone: "accent" },
        { label: "Schritte", value: "5", detail: "In logischer Reihenfolge", icon: ListChecks },
        { label: "Fortschritt", value: `${checked.length}/5`, detail: "In dieser Sitzung", icon: CheckCircle2, tone: "green" },
        { label: "Ziel", value: "3", detail: "Ergebnisse für nächste Woche", icon: Target },
      ]} />
      <section className="review-page-grid">
        <article className="review-run-card">
          <div className="module-card-title"><div><p className="eyebrow">WEEKLY REVIEW</p><h2>Von offen zu entschieden</h2></div><span>{Math.round((checked.length / steps.length) * 100)}%</span></div>
          <div className="review-run-progress"><i style={{ width: `${(checked.length / steps.length) * 100}%` }} /></div>
          {steps.map((step, index) => <div className={checked.includes(index) ? "review-step checked" : "review-step"} key={step.title}><button onClick={() => setChecked((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index])}>{checked.includes(index) ? <Check size={14} /> : index + 1}</button><span><strong>{step.title}</strong><p>{step.detail}</p><small><step.icon size={11} />{step.meta}</small></span><ChevronRight size={16} /></div>)}
        </article>
        <aside className="review-side-stack">
          <article><p className="eyebrow">ERGEBNIS</p><h3>Am Ende steht keine Liste, sondern Klarheit.</h3><div><span>1</span><p><strong>Engpass</strong><small>Was hält dich auf?</small></p></div><div><span>3</span><p><strong>Wochenziele</strong><small>Was zählt wirklich?</small></p></div><div><span>1</span><p><strong>Erster Schritt</strong><small>Was passiert als Nächstes?</small></p></div></article>
          <article className="review-rhythm"><p className="eyebrow">RHYTHMUS</p><h3>Kurze und große Reviews</h3><p><span>Täglich</span><strong>5 Min · Capture & Fokus</strong></p><p><span>Wöchentlich</span><strong>30 Min · System Review</strong></p><p><span>Monatlich</span><strong>60 Min · Richtung & Ziele</strong></p></article>
        </aside>
      </section>
      <p className="module-hint"><ShieldCheck size={14} />Die Häkchen dienen hier als Review-Vorschau und werden noch nicht dauerhaft gespeichert.</p>
    </>
  );
}

function SystemsPage() {
  return (
    <>
      <PageIntro section="systems" />
      <StatStrip items={[
        { label: "Gesundheit", value: "98%", detail: "Alle Kerndienste stabil", icon: Activity, tone: "green" },
        { label: "Dauerhaft", value: "4", detail: "Projekte, Tasks, Wissen, Counter", icon: Database },
        { label: "Übergang", value: "3", detail: "Notion, Shortcuts und Data Jar", icon: RotateCcw, tone: "accent" },
        { label: "Geplant", value: "1", detail: "Home Server", icon: Server },
      ]} />
      <section className="systems-layout">
        <article className="module-table-card systems-table-card">
          <div className="module-card-title"><div><p className="eyebrow">INTEGRATIONEN</p><h2>Dienste und Datenquellen</h2></div><button><Activity size={14} />Status prüfen</button></div>
          <div className="module-table-head systems-table"><span>System</span><span>Typ</span><span>Status</span><span>Aufgabe</span></div>
          {systemRows.map((system) => <div className="module-table-row systems-table" key={system.name}><span className="system-name"><i><system.icon size={15} /></i><strong>{system.name}</strong></span><span>{system.kind}</span><span><i className={`system-status system-${system.status.toLowerCase()}`}>{system.status}</i></span><span>{system.detail}</span></div>)}
        </article>
        <aside className="system-health-card"><div className="system-health-ring"><span><strong>98</strong><small>%</small></span></div><p className="eyebrow">SYSTEM HEALTH</p><h3>Stabil</h3><p>App und NEXUS-Datenkern reagieren normal. Der Notion/Data-Jar-Übergang ist bewusst sichtbar.</p><div><span><i />App</span><strong>Online</strong></div><div><span><i />Datenkern</span><strong>Gesichert</strong></div><div><span><i className="warn" />Shortcut</span><strong>Umstellung offen</strong></div></aside>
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
          <article className="settings-card"><div><span><Database size={18} /></span><p><strong>Datenquellen</strong><small>Klare Rollen statt unbemerkter Doppelpflege.</small></p></div><div className="settings-rows"><p><span><strong>NEXUS D1</strong><small>Projekte, Aufgaben, Wissen und Counter-Verlauf</small></span><i>Aktiv</i></p><p><span><strong>Data Jar</strong><small>Führender Pfandstand · automatisch über Notion abgeglichen</small></span><i>Synchron</i></p><p><span><strong>Notion V2</strong><small>Vorlage und Pfand-Synchronisationsbrücke</small></span><i>Verbunden</i></p></div></article>
          <article className="settings-card"><div><span><LockKeyhole size={18} /></span><p><strong>Privatsphäre</strong><small>NEXUS ist derzeit als private Site veröffentlicht.</small></p></div><div className="privacy-state"><ShieldCheck size={20} /><span><strong>Nur Marco</strong><small>Keine öffentliche Freigabe und keine Gruppen.</small></span></div></article>
          <article className="settings-card"><div><span><Archive size={18} /></span><p><strong>Backup & Wiederherstellung</strong><small>Vollständige Momentaufnahmen lassen sich im Backup-Center erstellen, prüfen und herunterladen.</small></p></div><a className="settings-secondary" href="/backups">Backup-Center öffnen</a></article>
        </div>
      </section>
    </>
  );
}

export function SectionWorkspace({ section }: { section: Exclude<SectionId, "overview" | "backups"> }) {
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

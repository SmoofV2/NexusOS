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
  Minus,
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

const projects = [
  { name: "NEXUS OS V3", area: "System", status: "Aktiv", progress: 46, next: "Mehrseiten-System veröffentlichen", due: "Heute", tone: "violet" },
  { name: "Smartwatch Setup", area: "Devices", status: "Aktiv", progress: 64, next: "Benachrichtigungen festlegen", due: "Diese Woche", tone: "green" },
  { name: "Home Server", area: "Infrastructure", status: "Planung", progress: 18, next: "Hardware-Entscheidung treffen", due: "Später", tone: "blue" },
  { name: "3D Printing", area: "Maker", status: "Pausiert", progress: 28, next: "Erstes Modell auswählen", due: "Ohne Termin", tone: "orange" },
];

const tasks = [
  { id: "task-1", title: "Mehrseiten-System abschließen", project: "NEXUS OS V3", priority: "Hoch", due: "Heute", group: "Heute" },
  { id: "task-2", title: "Pfand-Kurzbefehl auf neue API umstellen", project: "NEXUS OS V3", priority: "Hoch", due: "Danach", group: "Heute" },
  { id: "task-3", title: "V2-Datenfelder für Migration prüfen", project: "Migration", priority: "Mittel", due: "Diese Woche", group: "Diese Woche" },
  { id: "task-4", title: "Home-Server Hardware vergleichen", project: "Home Server", priority: "Mittel", due: "Diese Woche", group: "Diese Woche" },
  { id: "task-5", title: "Smartwatch Fokus-Modi testen", project: "Smartwatch Setup", priority: "Niedrig", due: "Wartet", group: "Wartet" },
];

const knowledgeItems = [
  { type: "Entscheidung", title: "NEXUS wird plattformunabhängig", area: "System", updated: "Heute", icon: CheckCircle2 },
  { type: "Konzept", title: "Notion V2 → V3 Datenmodell", area: "NEXUS OS", updated: "Gestern", icon: Layers3 },
  { type: "Referenz", title: "Siri- und Shortcut-Architektur", area: "Automation", updated: "Vor 2 Tagen", icon: Link2 },
  { type: "Idee", title: "Capture Center als universeller Eingang", area: "Workflow", updated: "Vor 3 Tagen", icon: Lightbulb },
  { type: "Notiz", title: "Home-Server Anforderungen", area: "Infrastructure", updated: "Diese Woche", icon: FileText },
];

const systemRows = [
  { name: "NEXUS Web App", kind: "Core", status: "Online", detail: "Private Site · V3", icon: Zap },
  { name: "D1 Counter Storage", kind: "Database", status: "Online", detail: "Dauerhafter Pfand-Verlauf", icon: Database },
  { name: "Notion V2", kind: "Legacy", status: "Verbunden", detail: "Vorlage und Übergangsquelle", icon: Layers3 },
  { name: "Apple Kurzbefehle", kind: "Automation", status: "Bereit", detail: "Pfand dazu", icon: Bot },
  { name: "Data Jar", kind: "Legacy", status: "Führend", detail: "Pfand-Source-of-Truth im Übergang", icon: Cloud },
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

function PageIntro({ section, action }: { section: keyof typeof pageConfig; action?: string }) {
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
        {action && <button className="primary-button module-primary"><Plus size={17} />{action}</button>}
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
  const active = projects.filter((project) => project.status === "Aktiv");
  return (
    <>
      <PageIntro section="projects" action="Projekt" />
      <StatStrip items={[
        { label: "Aktiv", value: "2", detail: "Mit nächstem Schritt", icon: Target },
        { label: "Planung", value: "1", detail: "Noch ohne Start", icon: CalendarDays },
        { label: "Pausiert", value: "1", detail: "Bewusst geparkt", icon: Archive },
        { label: "Ø Fortschritt", value: "39%", detail: "Über alle Projekte", icon: TrendingUp },
      ]} />
      <div className="module-toolbar">
        <div className="view-switcher">
          <button className={view === "board" ? "active" : ""} onClick={() => setView("board")}><KanbanSquare size={15} />Board</button>
          <button className={view === "list" ? "active" : ""} onClick={() => setView("list")}><LayoutList size={15} />Liste</button>
          <button className={view === "roadmap" ? "active" : ""} onClick={() => setView("roadmap")}><Calendar size={15} />Roadmap</button>
        </div>
        <div className="toolbar-actions"><button><Filter size={14} />Filter</button><button><Search size={14} />Suchen</button><button><MoreHorizontal size={15} /></button></div>
      </div>

      {view === "board" && (
        <section className="project-board-full">
          {[{ title: "Aktiv", items: active, tone: "green" }, { title: "Planung", items: projects.filter((p) => p.status === "Planung"), tone: "blue" }, { title: "Pausiert", items: projects.filter((p) => p.status === "Pausiert"), tone: "orange" }].map((column) => (
            <div className="board-column" key={column.title}>
              <div className="board-column-head"><span className={`column-dot ${column.tone}`} /> <strong>{column.title}</strong><small>{column.items.length}</small><button><Plus size={14} /></button></div>
              <div className="board-cards">
                {column.items.map((project) => (
                  <article className={`module-project-card project-${project.tone}`} key={project.name}>
                    <div><span>{project.area}</span><button><MoreHorizontal size={15} /></button></div>
                    <h3>{project.name}</h3>
                    <p><Target size={13} />{project.next}</p>
                    <div className="module-progress"><i style={{ width: `${project.progress}%` }} /></div>
                    <footer><span>{project.progress}%</span><small><Clock3 size={11} />{project.due}</small></footer>
                  </article>
                ))}
                <button className="board-add"><Plus size={15} />Projekt hinzufügen</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {view === "list" && (
        <section className="module-table-card">
          <div className="module-table-head project-table"><span>Projekt</span><span>Bereich</span><span>Status</span><span>Fortschritt</span><span>Nächster Schritt</span></div>
          {projects.map((project) => (
            <div className="module-table-row project-table" key={project.name}><strong>{project.name}</strong><span>{project.area}</span><span><i className={`status-pill status-${project.status.toLowerCase()}`}>{project.status}</i></span><span>{project.progress}%</span><span>{project.next}</span></div>
          ))}
        </section>
      )}

      {view === "roadmap" && (
        <section className="roadmap-view">
          <div className="roadmap-months"><span>August</span><span>September</span><span>Oktober</span></div>
          {projects.map((project, index) => (
            <div className="roadmap-row" key={project.name}><strong>{project.name}</strong><div><i className={`roadmap-bar road-${project.tone}`} style={{ left: `${index * 11}%`, width: `${26 + project.progress / 3}%` }}>{project.progress}%</i></div></div>
          ))}
        </section>
      )}
    </>
  );
}

function TasksPage() {
  const [view, setView] = useState<View>("focus");
  const [completed, setCompleted] = useState<string[]>([]);
  function toggleTask(id: string) {
    setCompleted((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }
  return (
    <>
      <PageIntro section="tasks" action="Aufgabe" />
      <StatStrip items={[
        { label: "Heute", value: "2", detail: "Beide wichtig", icon: Target, tone: "accent" },
        { label: "Diese Woche", value: "2", detail: "Danach einplanen", icon: CalendarDays },
        { label: "Wartet", value: "1", detail: "Kein aktiver Block", icon: Clock3 },
        { label: "Erledigt", value: `${completed.length}`, detail: "In dieser Ansicht", icon: CheckCircle2, tone: "green" },
      ]} />
      <div className="module-toolbar">
        <div className="view-switcher">
          <button className={view === "focus" ? "active" : ""} onClick={() => setView("focus")}><Target size={15} />Fokus</button>
          <button className={view === "all" ? "active" : ""} onClick={() => setView("all")}><ListChecks size={15} />Alle</button>
          <button className={view === "calendar" ? "active" : ""} onClick={() => setView("calendar")}><Calendar size={15} />Kalender</button>
        </div>
        <div className="toolbar-actions"><button><Filter size={14} />Filter</button><button><MoreHorizontal size={15} /></button></div>
      </div>

      {view !== "calendar" ? (
        <section className="tasks-workspace">
          <div className="task-groups">
            {(view === "focus" ? ["Heute", "Diese Woche"] : ["Heute", "Diese Woche", "Wartet"]).map((group) => (
              <article className="task-group-card" key={group}>
                <header><span className={`task-group-dot group-${group.replace(" ", "-").toLowerCase()}`} /><strong>{group}</strong><small>{tasks.filter((task) => task.group === group).length}</small><button><Plus size={14} /></button></header>
                {tasks.filter((task) => task.group === group).map((task) => (
                  <div className={completed.includes(task.id) ? "full-task-row completed" : "full-task-row"} key={task.id}>
                    <button className="full-task-check" onClick={() => toggleTask(task.id)} aria-label={`${task.title} als erledigt markieren`}>{completed.includes(task.id) && <Check size={12} />}</button>
                    <span><strong>{task.title}</strong><small>{task.project}</small></span>
                    <i className={`priority priority-${task.priority.toLowerCase()}`}>{task.priority}</i>
                    <time>{task.due}</time>
                    <button className="task-more"><MoreHorizontal size={15} /></button>
                  </div>
                ))}
              </article>
            ))}
          </div>
          <aside className="task-focus-side">
            <p className="eyebrow">FOKUSREGEL</p><h3>Nur der nächste Schritt zählt.</h3><p>Aufgaben gehören zu einem Projekt oder einem Bereich. Alles andere landet zuerst im Capture Center.</p>
            <div className="focus-rule"><Target size={18} /><span><strong>Heute maximal 3</strong><small>Aktuell sind 2 geplant</small></span></div>
            <div className="focus-rule"><Inbox size={18} /><span><strong>Inbox auf null</strong><small>Capture täglich sortieren</small></span></div>
          </aside>
        </section>
      ) : (
        <section className="task-calendar">
          {["Mo 10", "Di 11", "Mi 12", "Do 13", "Fr 14", "Sa 15", "So 16"].map((day, index) => <div key={day}><strong>{day}</strong>{index === 1 && <span>NEXUS Seiten</span>}{index === 3 && <span>Shortcut API</span>}{index === 4 && <span>Weekly Review</span>}</div>)}
        </section>
      )}
      <p className="module-hint"><ShieldCheck size={14} />Das Abhaken ist in dieser Strukturvorschau lokal. Die dauerhafte Task-Datenbank folgt mit der V2-Migration.</p>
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
    fetch("/api/counters/pfand")
      .then(async (response) => {
        const data = (await response.json()) as { counter?: PfandCounter; error?: string };
        if (!response.ok || !data.counter) throw new Error(data.error || "Counter nicht verfügbar");
        if (!cancelled) setCounter(data.counter);
      })
      .catch((requestError) => !cancelled && setError(requestError instanceof Error ? requestError.message : "Counter nicht verfügbar"));
    return () => { cancelled = true; };
  }, []);

  const total = useMemo(() => (counter?.currentCount ?? 17) * (counter?.unitValueCents ?? 50), [counter]);

  async function change(delta: number) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/counters/pfand", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: delta > 0 ? "Added" : "Removed", bottles: delta, source: "App", idempotencyKey: `nexus-counter-page-${crypto.randomUUID()}` }) });
      const data = (await response.json()) as { counter?: PfandCounter; error?: string };
      if (data.counter) setCounter(data.counter);
      if (!response.ok || !data.counter) throw new Error(data.error || "Änderung fehlgeschlagen");
      setCounter(data.counter); setNotice(delta > 0 ? "+1 Flasche gespeichert" : "−1 Flasche gespeichert"); window.setTimeout(() => setNotice(""), 2200);
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Änderung fehlgeschlagen"); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageIntro section="counter" />
      <section className="counter-page-grid">
        <article className="counter-focus-card">
          <div className="counter-focus-top"><span className="counter-bottle-large"><i /></span><div><p>PFAND · AKTIV</p><strong>{counter?.currentCount ?? 17}</strong><span>{counter?.unitLabel ?? "Flaschen"}</span></div></div>
          <div className="counter-money"><span><small>Gesamtwert</small><strong>{money(total, counter?.currency)}</strong></span><span><small>Wert je Einheit</small><strong>{money(counter?.unitValueCents ?? 50, counter?.currency)}</strong></span></div>
          <div className="counter-page-actions"><button onClick={() => change(-1)} disabled={!counter || counter.currentCount <= 0 || busy}><Minus size={19} />Korrigieren</button><button onClick={() => change(1)} disabled={!counter || busy}>{busy ? <RotateCcw className="spinner-icon" size={18} /> : <Plus size={19} />}Flasche hinzufügen</button></div>
          {error && <p className="counter-page-error">{error}</p>}
          <div className="counter-truth"><Database size={16} /><span><strong>Dauerhaft gespeichert</strong><small>Jede Änderung erzeugt ein eigenes Ereignis; doppelte Aufrufe werden erkannt.</small></span></div>
        </article>
        <article className="counter-siri-card">
          <span><Mic2 size={22} /></span><p className="eyebrow">SPRACHBEFEHL</p><h3>„Pfand dazu“</h3><p>Dieser Name bleibt unverändert. Der vorhandene Kurzbefehl wird in der nächsten Phase auf die NEXUS-API umgestellt.</p>
          <div><i className="connection ready" /><span><strong>API bereit</strong><small>Shortcut noch nicht umgestellt</small></span></div>
        </article>
      </section>

      <StatStrip items={[
        { label: "Flaschen", value: `${counter?.currentCount ?? 17}`, detail: "Aktueller Stand", icon: PackageCheck, tone: "accent" },
        { label: "Pfandwert", value: money(total, counter?.currency), detail: "Automatisch berechnet", icon: CircleDollarSign },
        { label: "Ereignisse", value: `${counter?.events.length ?? 0}`, detail: "Letzte 12 geladen", icon: Activity },
        { label: "Quelle", value: "Data Jar", detail: "Im Übergang führend", icon: Cloud },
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
  const filtered = knowledgeItems.filter((item) => `${item.title} ${item.type} ${item.area}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <PageIntro section="knowledge" action="Eintrag" />
      <section className="knowledge-layout">
        <div>
          <div className="knowledge-search"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Wissen, Entscheidungen und Ideen durchsuchen …" /></div>
          <div className="knowledge-type-grid">
            {[{ label: "Entscheidungen", count: 8, icon: CheckCircle2 }, { label: "Ideen", count: 14, icon: Lightbulb }, { label: "Referenzen", count: 21, icon: Link2 }, { label: "Notizen", count: 32, icon: FileText }].map((type) => <article key={type.label}><span><type.icon size={18} /></span><strong>{type.count}</strong><p>{type.label}</p></article>)}
          </div>
          <section className="module-table-card knowledge-list-card">
            <div className="module-card-title"><div><p className="eyebrow">BIBLIOTHEK</p><h2>Zuletzt bearbeitet</h2></div><button><Filter size={14} />Alle Typen</button></div>
            {filtered.map((item) => <div className="knowledge-row" key={item.title}><span><item.icon size={17} /></span><span><strong>{item.title}</strong><small>{item.type}</small></span><i><Tag size={11} />{item.area}</i><time>{item.updated}</time><button><MoreHorizontal size={15} /></button></div>)}
            {!filtered.length && <div className="module-empty"><Search size={24} /><strong>Kein Treffer</strong><p>Versuche einen anderen Suchbegriff.</p></div>}
          </section>
        </div>
        <aside className="knowledge-side">
          <article className="pinned-note"><span><Sparkles size={18} /></span><p className="eyebrow">ANGEHEFTET</p><h3>NEXUS Prinzip</h3><blockquote>„Ein Ort für jedes Ding — und ein klarer nächster Schritt für jedes aktive Projekt.“</blockquote><small>Systementscheidung · Heute</small></article>
          <article className="knowledge-collections"><p className="eyebrow">SAMMLUNGEN</p><h3>Nach Bereich</h3>{["NEXUS OS", "Automation", "Infrastructure", "Persönlich"].map((area, index) => <div key={area}><span><FolderKanban size={14} />{area}</span><small>{[12, 9, 7, 18][index]}</small></div>)}</article>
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
      <PageIntro section="finance" action="Eintrag" />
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
      <PageIntro section="review" action="Review starten" />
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
      <PageIntro section="systems" action="Verbindung" />
      <StatStrip items={[
        { label: "Gesundheit", value: "98%", detail: "Alle Kerndienste stabil", icon: Activity, tone: "green" },
        { label: "Online", value: "3", detail: "App, Datenbank, Notion", icon: Zap },
        { label: "Übergang", value: "2", detail: "Shortcuts und Data Jar", icon: RotateCcw, tone: "accent" },
        { label: "Geplant", value: "1", detail: "Home Server", icon: Server },
      ]} />
      <section className="systems-layout">
        <article className="module-table-card systems-table-card">
          <div className="module-card-title"><div><p className="eyebrow">INTEGRATIONEN</p><h2>Dienste und Datenquellen</h2></div><button><Activity size={14} />Status prüfen</button></div>
          <div className="module-table-head systems-table"><span>System</span><span>Typ</span><span>Status</span><span>Aufgabe</span></div>
          {systemRows.map((system) => <div className="module-table-row systems-table" key={system.name}><span className="system-name"><i><system.icon size={15} /></i><strong>{system.name}</strong></span><span>{system.kind}</span><span><i className={`system-status system-${system.status.toLowerCase()}`}>{system.status}</i></span><span>{system.detail}</span></div>)}
        </article>
        <aside className="system-health-card"><div className="system-health-ring"><span><strong>98</strong><small>%</small></span></div><p className="eyebrow">SYSTEM HEALTH</p><h3>Stabil</h3><p>App und Counter-Speicher reagieren normal. Der Notion/Data-Jar-Übergang ist bewusst sichtbar.</p><div><span><i />App</span><strong>Online</strong></div><div><span><i />Datenbank</span><strong>Gesichert</strong></div><div><span><i className="warn" />Shortcut</span><strong>Umstellung offen</strong></div></aside>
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
          <article className="settings-card"><div><span><Database size={18} /></span><p><strong>Datenquellen</strong><small>Klare Rollen statt unbemerkter Doppelpflege.</small></p></div><div className="settings-rows"><p><span><strong>NEXUS D1</strong><small>Neuer Counter-Verlauf</small></span><i>Aktiv</i></p><p><span><strong>Data Jar</strong><small>Pfand im Übergang</small></span><i className="warning">Führend</i></p><p><span><strong>Notion V2</strong><small>Vorlage für Migration</small></span><i>Verbunden</i></p></div></article>
          <article className="settings-card"><div><span><LockKeyhole size={18} /></span><p><strong>Privatsphäre</strong><small>NEXUS ist derzeit als private Site veröffentlicht.</small></p></div><div className="privacy-state"><ShieldCheck size={20} /><span><strong>Nur Marco</strong><small>Keine öffentliche Freigabe und keine Gruppen.</small></span></div></article>
          <article className="settings-card"><div><span><Archive size={18} /></span><p><strong>Backup & Wiederherstellung</strong><small>Versionsstände werden bei jeder Veröffentlichung gespeichert. Ein vollständiger Datenexport folgt mit der Migration.</small></p></div><button className="settings-secondary">Versionsverlauf ansehen</button></article>
        </div>
      </section>
    </>
  );
}

export function SectionWorkspace({ section }: { section: Exclude<SectionId, "overview"> }) {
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

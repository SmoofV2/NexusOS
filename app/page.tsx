"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- NEXUS uses reliable full-document navigation across its multi-page workspaces. */

import {
  Archive,
  Bell,
  BookOpen,
  Bot,
  Boxes,
  CalendarDays,
  CalendarCheck2,
  Check,
  ChevronRight,
  CircleDollarSign,
  Cloud,
  Command,
  FileUp,
  FolderKanban,
  Gauge,
  Home,
  History,
  Layers3,
  ListTodo,
  Menu,
  Mic2,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  Server,
  Settings,
  Sparkles,
  Target,
  TimerReset,
  WalletCards,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CaptureCenter, type CaptureType } from "./components/CaptureCenter";
import { GlobalCommandCenter } from "./components/GlobalCommandCenter";

type Theme = "violet" | "blue" | "green";

const themeLabels: Record<Theme, string> = {
  violet: "Violettes Farbschema",
  blue: "Blaues Farbschema",
  green: "Grünes Farbschema",
};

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

type ReviewSummary = {
  id: string;
  periodKey: string;
  status: "In Arbeit" | "Abgeschlossen";
  completedSteps: string[];
  bottleneck: string;
  goals: [string, string, string];
  nextAction: string;
};

type DashboardCalendarEvent = {
  id: string;
  title: string;
  startDate: string;
  startTime: string | null;
  allDay: boolean;
  eventType: string;
};

const navigation = [
  { label: "Übersicht", icon: Home, href: "/" },
  { label: "Heute & Woche", icon: CalendarCheck2, href: "/today" },
  { label: "Kalender", icon: CalendarDays, href: "/calendar" },
  { label: "Projekte", icon: FolderKanban, href: "/projects" },
  { label: "Aufgaben", icon: ListTodo, href: "/tasks" },
  { label: "Counter", icon: Gauge, href: "/counter" },
  { label: "Wissen", icon: BookOpen, href: "/knowledge" },
  { label: "Finanzen", icon: WalletCards, href: "/finance" },
  { label: "Review", icon: TimerReset, href: "/review" },
  { label: "Systeme", icon: Boxes, href: "/systems" },
  { label: "Mitteilungen", icon: Bell, href: "/notifications", nested: true },
  { label: "Automationen", icon: Zap, href: "/automations", nested: true },
  { label: "Datenimport", icon: FileUp, href: "/import", nested: true },
  { label: "Changelog", icon: History, href: "/changelog", nested: true },
  { label: "Backups", icon: Archive, href: "/backups" },
];

const projects = [
  {
    id: "project-nexus-v3",
    title: "NEXUS OS V3",
    area: "System",
    progress: 46,
    status: "Im Aufbau",
    tone: "violet",
  },
  {
    id: "project-home-server",
    title: "Home Server",
    area: "Infrastructure",
    progress: 18,
    status: "Geplant",
    tone: "blue",
  },
  {
    id: "project-smartwatch",
    title: "Smartwatch Setup",
    area: "Devices",
    progress: 64,
    status: "Aktiv",
    tone: "green",
  },
];

const focusTasks = [
  { title: "Dashboard-Grundlage abschließen", project: "NEXUS OS V3", due: "Heute" },
  { title: "Counter API mit Siri verbinden", project: "NEXUS OS V3", due: "Danach" },
  { title: "V2-Datenfelder zuordnen", project: "Migration", due: "Diese Woche" },
];

const recentKnowledge = [
  { type: "Entscheidung", title: "NEXUS wird plattformunabhängig", updated: "Heute aktualisiert" },
  { type: "Konzept", title: "Notion V2 → V3 Datenmodell", updated: "Gestern aktualisiert" },
];

const integrations = [
  { name: "Notion V2", detail: "Vorlage verbunden", icon: Layers3, state: "online" },
  { name: "Apple Kurzbefehle", detail: "NEXUS-Anbindung offen", icon: Zap, state: "sync" },
  { name: "Data Jar", detail: "Synchronisiert über Pfand Log", icon: Cloud, state: "online" },
  { name: "NEXUS Kalender", detail: "Termine & ICS-Export", icon: CalendarDays, state: "online" },
  { name: "Home Server", detail: "Deployment geplant", icon: Server, state: "planned" },
];

function money(cents: number, currency = "PLN") {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

function eventTime(value: string) {
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function greetingFor(date: Date) {
  const hour = date.getHours();
  if (hour < 5) return "Gute Nacht";
  if (hour < 11) return "Guten Morgen";
  if (hour < 18) return "Guten Tag";
  return "Guten Abend";
}

function localWeekKey(date = new Date()) {
  const localDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = localDate.getUTCDay() || 7;
  localDate.setUTCDate(localDate.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(localDate.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((localDate.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${localDate.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function HomePage() {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "violet";
    const savedTheme = window.localStorage.getItem("nexus-theme") as Theme | null;
    return savedTheme && ["violet", "blue", "green"].includes(savedTheme)
      ? savedTheme
      : "violet";
  });
  const [active, setActive] = useState("Übersicht");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [counter, setCounter] = useState<PfandCounter | null>(null);
  const [counterBusy, setCounterBusy] = useState(false);
  const [counterError, setCounterError] = useState("");
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureType, setCaptureType] = useState<CaptureType>("task");
  const [notice, setNotice] = useState("");
  const [greeting, setGreeting] = useState("Guten Tag");
  const [weekday, setWeekday] = useState("Heute");
  const [dashboardProjects, setDashboardProjects] = useState(projects);
  const [dashboardTasks, setDashboardTasks] = useState(focusTasks);
  const [dashboardKnowledge, setDashboardKnowledge] = useState(recentKnowledge);
  const [dashboardReview, setDashboardReview] = useState<ReviewSummary | null>(null);
  const [dashboardCalendar, setDashboardCalendar] = useState<DashboardCalendarEvent[]>([]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("nexus-theme", theme);
  }, [theme]);

  useEffect(() => {
    function updateClockCopy() {
      const now = new Date();
      setGreeting(greetingFor(now));
      setWeekday(new Intl.DateTimeFormat("de-DE", { weekday: "long" }).format(now));
    }
    updateClockCopy();
    const timer = window.setInterval(updateClockCopy, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadWorkspaceSummary() {
      try {
        const calendarStart = new Date();
        const calendarEnd = new Date(calendarStart);
        calendarEnd.setDate(calendarStart.getDate() + 7);
        const [projectResponse, taskResponse, knowledgeResponse, reviewResponse, calendarResponse] = await Promise.all([
          fetch("/api/projects"),
          fetch("/api/tasks"),
          fetch("/api/knowledge"),
          fetch(`/api/reviews?period=${encodeURIComponent(localWeekKey())}`),
          fetch(`/api/calendar?start=${localDateKey(calendarStart)}&end=${localDateKey(calendarEnd)}`),
        ]);
        const projectData = await projectResponse.json() as { projects?: Array<{ id: string; name: string; area: string; progress: number; status: string; tone: string }> };
        const taskData = await taskResponse.json() as { tasks?: Array<{ title: string; projectName: string; dueLabel: string; groupLabel: string; completed: boolean }> };
        const knowledgeData = await knowledgeResponse.json() as { items?: Array<{ type: string; title: string; updatedAt: string }> };
        const reviewData = await reviewResponse.json() as { review?: ReviewSummary };
        const calendarData = await calendarResponse.json() as { events?: DashboardCalendarEvent[] };
        if (cancelled) return;
        if (projectResponse.ok && projectData.projects) {
          setDashboardProjects(projectData.projects.map((project) => ({
            id: project.id,
            title: project.name,
            area: project.area,
            progress: project.progress,
            status: project.status,
            tone: project.tone,
          })));
        }
        if (taskResponse.ok && taskData.tasks) {
          setDashboardTasks(taskData.tasks
            .filter((task) => task.groupLabel === "Heute" && !task.completed)
            .slice(0, 3)
            .map((task) => ({ title: task.title, project: task.projectName, due: task.dueLabel })));
        }
        if (knowledgeResponse.ok && knowledgeData.items) {
          setDashboardKnowledge(knowledgeData.items.slice(0, 2).map((item) => ({
            type: item.type,
            title: item.title,
            updated: `${eventTime(item.updatedAt)} aktualisiert`,
          })));
        }
        if (reviewResponse.ok && reviewData.review) setDashboardReview(reviewData.review);
        if (calendarResponse.ok && calendarData.events) setDashboardCalendar(calendarData.events);
      } catch {
        // The initial dashboard content remains visible if a data source is temporarily unavailable.
      }
    }
    loadWorkspaceSummary();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadCounter() {
      try {
        const response = await fetch("/api/counters/pfand");
        const data = (await response.json()) as { counter?: PfandCounter; error?: string };
        if (!response.ok || !data.counter) throw new Error(data.error || "Counter nicht verfügbar");
        if (!cancelled) setCounter(data.counter);
      } catch (error) {
        if (!cancelled) {
          setCounterError(error instanceof Error ? error.message : "Counter nicht verfügbar");
        }
      }
    }
    void loadCounter();
    const handleFocus = () => { void loadCounter(); };
    window.addEventListener("focus", handleFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  const totalValue = useMemo(
    () => (counter ? counter.currentCount * counter.unitValueCents : 850),
    [counter],
  );

  function navigate(label: string, target: string) {
    setActive(label);
    setMobileMenu(false);
    window.location.assign(target);
  }

  function openCapture(type: CaptureType = "task") {
    setCaptureType(type);
    setCaptureOpen(true);
  }

  async function refreshCounter() {
    if (counterBusy) return;
    setCounterBusy(true);
    setCounterError("");
    try {
      const response = await fetch("/api/counters/pfand");
      const data = (await response.json()) as { counter?: PfandCounter; error?: string };
      if (!response.ok || !data.counter) throw new Error(data.error || "Abgleich fehlgeschlagen");
      setCounter(data.counter);
      setNotice(data.counter.sync.verified ? `Verbindung bestätigt: ${data.counter.currentCount} Flaschen in Data Jar und NEXUS.` : data.counter.sync.message);
      window.setTimeout(() => setNotice(""), 2600);
    } catch (error) {
      setCounterError(error instanceof Error ? error.message : "Abgleich fehlgeschlagen");
    } finally {
      setCounterBusy(false);
    }
  }

  return (
    <main className="nexus-app">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`} aria-label="Hauptnavigation">
        <button className="brand" onClick={() => navigate("Übersicht", "/")} aria-label="NEXUS Übersicht">
          <span className="brand-mark"><Command size={20} /></span>
          <span className="brand-copy"><strong>NEXUS</strong><small>OS · V3 alpha</small></span>
        </button>

        <nav className="nav-list">
          {navigation.map((item) => (
            <button
              key={item.label}
              className={`${active === item.label ? "nav-item active" : "nav-item"}${"nested" in item && item.nested ? " nav-subitem" : ""}`}
              onClick={() => navigate(item.label, item.href)}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="server-mini">
            <span className="status-dot" />
            <span><strong>System stabil</strong><small>Alle Dienste verfügbar</small></span>
          </div>
          <button className="nav-item" onClick={() => navigate("Einstellungen", "/settings")}><Settings size={18} /><span>Einstellungen</span></button>
        </div>
      </aside>

      {mobileMenu && <button className="menu-backdrop" aria-label="Menü schließen" onClick={() => setMobileMenu(false)} />}

      <section className="workspace">
        <header className="topbar">
          <button className="mobile-menu-button" onClick={() => setMobileMenu(true)} aria-label="Menü öffnen" aria-expanded={mobileMenu}>
            <Menu size={20} />
          </button>
          <GlobalCommandCenter onCapture={openCapture} placeholder="NEXUS durchsuchen …" />
          <div className="top-actions">
            <div className="theme-switcher" aria-label="Farbschema wählen">
              {(["violet", "blue", "green"] as Theme[]).map((color) => (
                <button
                  key={color}
                  className={`theme-dot theme-${color} ${theme === color ? "selected" : ""}`}
                  aria-label={themeLabels[color]}
                  onClick={() => setTheme(color)}
                />
              ))}
            </div>
            <a className="icon-button" href="/notifications" aria-label="Mitteilungen öffnen"><Bell size={18} /><span className="notification-dot" /></a>
            <button className="avatar" aria-label="Profil von Marco">MS</button>
          </div>
        </header>

        <div className="page-grid dashboard-page-grid">
          <div className="main-column">
            <section className="hero" id="overview">
              <div>
                <p className="eyebrow">{weekday} · Systemübersicht</p>
                <h1>{greeting}, Marco.</h1>
                <p>Alles Wichtige an einem Ort — ruhig, klar und handlungsbereit.</p>
              </div>
              <button className="primary-button" onClick={() => openCapture("task")}>
                <Plus size={17} /> Schnell erfassen
              </button>
            </section>

            <section className="mobile-command-center" aria-label="Mobile NEXUS Übersicht">
              <article className="mobile-focus-card">
                <div className="mobile-card-heading"><span><Target size={18} /></span><div><p className="eyebrow">JETZT</p><h2>Dein nächster Schritt</h2></div><a href="/tasks" aria-label="Alle Aufgaben öffnen"><ChevronRight size={18} /></a></div>
                {dashboardTasks[0] ? <div className="mobile-focus-task"><strong>{dashboardTasks[0].title}</strong><span>{dashboardTasks[0].project} · {dashboardTasks[0].due}</span></div> : <div className="mobile-focus-task"><strong>Heute ist alles erledigt.</strong><span>Nutze den freien Fokus bewusst.</span></div>}
              </article>

              <div className="mobile-glance-grid">
                <a href="/projects"><span><FolderKanban size={17} /></span><small>Projekte</small><strong>{dashboardProjects.filter((project) => project.status === "Aktiv").length}</strong><em>aktiv</em></a>
                <a href="/counter"><span><PackageCheck size={17} /></span><small>Pfand</small><strong>{counter?.currentCount ?? 17}</strong><em>{money(totalValue, counter?.currency)}</em></a>
                <a href="/review"><span><TimerReset size={17} /></span><small>Review</small><strong>{dashboardReview ? `${Math.round((dashboardReview.completedSteps.length / 5) * 100)}%` : "0%"}</strong><em>{dashboardReview?.status ?? "Starten"}</em></a>
                <a href="/calendar"><span><CalendarDays size={17} /></span><small>Termine</small><strong>{dashboardCalendar.length}</strong><em>{dashboardCalendar[0]?.startTime || (dashboardCalendar[0] ? "Ganztägig" : "Frei")}</em></a>
              </div>

              <a className="mobile-week-card" href="/review">
                <span><Sparkles size={18} /></span>
                <div><small>WOCHENFOKUS</small><strong>{dashboardReview?.goals.find(Boolean) || "Erstes Wochenziel im Review festlegen"}</strong><em>{dashboardReview?.nextAction || "Danach den ersten konkreten Schritt bestimmen."}</em></div>
                <ChevronRight size={17} />
              </a>

              <div className="mobile-quick-actions" aria-label="Schnellaktionen">
                <button onClick={() => openCapture("task")}><span><Plus size={19} /></span><strong>Erfassen</strong><small>Neue Aufgabe</small></button>
                <a href="shortcuts://run-shortcut?name=Pfand%20dazu"><span><Mic2 size={19} /></span><strong>Pfand dazu</strong><small>Siri-Kurzbefehl</small></a>
                <a href="/calendar"><span><CalendarDays size={19} /></span><strong>Kalender</strong><small>Termin planen</small></a>
                <a href="/review"><span><TimerReset size={19} /></span><strong>Review</strong><small>Woche klären</small></a>
              </div>
            </section>

            <section className="kpi-grid" aria-label="Kennzahlen">
              <article className="kpi-card">
                <span className="kpi-icon"><FolderKanban size={19} /></span>
                <div><small>Aktive Projekte</small><strong>{dashboardProjects.filter((project) => project.status === "Aktiv").length}</strong><span className="trend">Dauerhaft gespeichert</span></div>
                <svg viewBox="0 0 120 42" aria-hidden="true"><path d="M2 35 C18 33, 18 23, 33 25 S51 8, 67 15 S88 27, 118 5" /></svg>
              </article>
              <article className="kpi-card">
                <span className="kpi-icon"><ListTodo size={19} /></span>
                <div><small>Fokus-Aufgaben</small><strong>{dashboardTasks.length}</strong><span className="trend neutral">Für heute</span></div>
                <svg viewBox="0 0 120 42" aria-hidden="true"><path d="M2 31 C18 25, 25 34, 38 20 S59 23, 73 12 S98 17, 118 7" /></svg>
              </article>
              <article className="kpi-card counter-kpi">
                <span className="kpi-icon"><PackageCheck size={19} /></span>
                <div><small>Pfand-Counter</small><strong>{counter?.currentCount ?? 17}</strong><span className="trend">{money(totalValue)}</span></div>
                <div className="bottle-bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
              </article>
              <article className="kpi-card">
                <span className="kpi-icon"><CalendarDays size={19} /></span>
                <div><small>Nächster Termin</small><strong>{dashboardCalendar[0]?.startTime || (dashboardCalendar[0] ? "Tag" : "Frei")}</strong><span className="trend neutral">{dashboardCalendar[0]?.title ?? "Keine festen Termine"}</span></div>
                <svg viewBox="0 0 120 42" aria-hidden="true"><path d="M2 15 C21 11, 32 18, 47 13 S70 15, 84 9 S103 10, 118 5" /></svg>
              </article>
            </section>

            <section className="section-block" id="projects">
              <div className="section-heading">
                <div><p className="eyebrow">WORK HUB</p><h2>Aktive Projekte</h2></div>
                <button className="text-button" onClick={() => navigate("Projekte", "/projects")}>Alle Projekte <ChevronRight size={15} /></button>
              </div>
              <div className="project-grid">
                {dashboardProjects.slice(0, 3).map((project) => (
                  <a className={`project-card tone-${project.tone}`} href={`/projects/${project.id}`} key={project.id}>
                    <div className="project-top"><span>{project.area}</span><small>{project.status}</small></div>
                    <h3>{project.title}</h3>
                    <div className="progress-line"><i style={{ width: `${project.progress}%` }} /></div>
                    <div className="project-meta"><span>{project.progress}%</span><span>Projekt öffnen <ChevronRight size={12} /></span></div>
                  </a>
                ))}
              </div>
            </section>

            <section className="split-grid">
              <article className="panel" id="tasks">
                <div className="section-heading compact">
                  <div><p className="eyebrow">HEUTE</p><h2>Fokus-Aufgaben</h2></div>
                  <Target size={19} className="accent-icon" />
                </div>
                <div className="task-list">
                  {dashboardTasks.map((task, index) => (
                    <button className="task-row" key={task.title}>
                      <span className="task-check">{index === 0 ? <span /> : null}</span>
                      <span className="task-copy"><strong>{task.title}</strong><small>{task.project}</small></span>
                      <span className="task-due">{task.due}</span>
                    </button>
                  ))}
                </div>
              </article>

              <article className="panel review-panel" id="review">
                <div className="section-heading compact">
                  <div><p className="eyebrow">RHYTHMUS</p><h2>Review, das weiterführt</h2></div>
                  <CalendarDays size={19} className="accent-icon" />
                </div>
                <div className="review-flow">
                  {(dashboardReview?.goals.some(Boolean) ? dashboardReview.goals : ["Inbox leeren", "Engpass wählen", "Nächsten Schritt setzen"]).map((goal, index) => (
                    <div key={`${goal}-${index}`}><span>{String(index + 1).padStart(2, "0")}</span><p><strong>{dashboardReview?.goals.some(Boolean) ? goal || "Noch offen" : ["Sammeln", "Entscheiden", "Planen"][index]}</strong><small>{dashboardReview?.goals.some(Boolean) ? "Wochenziel" : goal}</small></p></div>
                  ))}
                </div>
                <a className="next-review" href="/review"><span>{dashboardReview?.status === "Abgeschlossen" ? "Weekly Review abgeschlossen" : "Aktueller Weekly Review"}</span><strong>{dashboardReview ? `${Math.round((dashboardReview.completedSteps.length / 5) * 100)}% · Öffnen` : "Starten"}</strong></a>
              </article>
            </section>

            <section className="counter-section" id="counter">
              <div className="section-heading">
                <div><p className="eyebrow">COUNTER CENTER</p><h2>Pfand</h2></div>
                <div className="siri-badge"><Mic2 size={15} /><span>Siri: „Pfand dazu“</span></div>
              </div>
              <div className="counter-layout">
                <article className="counter-main-card">
                  <div className="counter-visual">
                    <div className="bottle-shape"><span /></div>
                    <div>
                      <small>Aktueller Stand</small>
                      <strong>{counter?.currentCount ?? 17}</strong>
                      <span>{counter?.unitLabel ?? "Flaschen"}</span>
                    </div>
                  </div>
                  <div className="counter-value">
                    <small>Gespeicherter Wert</small>
                    <strong>{money(totalValue, counter?.currency)}</strong>
                    <span>{money(counter?.unitValueCents ?? 50, counter?.currency)} pro Flasche</span>
                  </div>
                  <div className="counter-controls">
                    <button onClick={refreshCounter} disabled={counterBusy} aria-label="Data Jar erneut abgleichen">{counterBusy ? <span className="spinner" /> : <RotateCcw size={18} />}</button>
                    <a className="add-button" href="shortcuts://run-shortcut?name=Pfand%20dazu"><Mic2 size={18} />Pfand dazu</a>
                  </div>
                  {counterError && <p className="counter-error">{counterError}</p>}
                  <div className="source-truth"><Cloud size={15} /><span><strong>Data Jar · {counter?.sync.verified ? "Verbunden" : counter?.sync.status ?? "Wartet"}</strong><small>{counter?.sync.verified ? `${counter.sync.externalCount} Flaschen bestätigt · zuletzt ${eventTime(counter.sync.lastSuccessAt ?? counter.updatedAt)}` : counter?.sync.message ?? "Der erste automatische Abgleich wird vorbereitet"}</small></span></div>
                </article>

                <article className="counter-history panel">
                  <div className="history-heading"><div><small>Letzte Änderungen</small><strong>Ereignisverlauf</strong></div><Archive size={18} /></div>
                  <div className="event-list">
                    {counter?.events.length ? counter.events.slice(0, 5).map((event) => (
                      <div className="event-row" key={event.id}>
                        <span className={event.delta > 0 ? "event-icon plus" : "event-icon minus"}>{event.delta > 0 ? <Plus size={14} /> : <Minus size={14} />}</span>
                        <span><strong>{event.action === "Added" ? "Flasche hinzugefügt" : "Stand korrigiert"}</strong><small>{event.source} · {eventTime(event.occurredAt)}</small></span>
                        <b>{event.delta > 0 ? "+" : ""}{event.delta}</b>
                      </div>
                    )) : (
                      <div className="empty-events"><PackageCheck size={22} /><strong>Startstand übernommen</strong><span>17 Flaschen aus Data Jar. Neue Änderungen erscheinen hier.</span></div>
                    )}
                  </div>
                </article>
              </div>
            </section>

            <section className="lower-grid" id="knowledge">
              <article className="panel knowledge-panel">
                <div className="section-heading compact"><div><p className="eyebrow">BRAIN</p><h2>Zuletzt im Wissen</h2></div><BookOpen size={19} className="accent-icon" /></div>
                <div className="knowledge-cards">{dashboardKnowledge.map((item) => <div key={item.title}><span>{item.type}</span><strong>{item.title}</strong><small>{item.updated}</small></div>)}</div>
              </article>
              <article className="panel finance-panel" id="finance">
                <div className="section-heading compact"><div><p className="eyebrow">FINANCE</p><h2>Wert im Blick</h2></div><CircleDollarSign size={19} className="accent-icon" /></div>
                <div className="finance-number"><strong>{money(totalValue)}</strong><span>Pfandwert aktuell</span></div>
                <div className="mini-bars"><i /><i /><i /><i /><i /><i /><i /></div>
              </article>
            </section>
          </div>

          <aside className="right-rail" aria-label="Systeminformationen">
            <section className="rail-card focus-card">
              <p className="eyebrow">JETZT</p>
              <h2>Data Core</h2>
              <p>Projekte, Aufgaben, Wissen und Termine sind dauerhaft in NEXUS gespeichert.</p>
              <div className="focus-progress"><i /><span>64%</span></div>
              <button onClick={() => navigate("Projekte", "/projects")}><Sparkles size={16} /> Build-Plan öffnen</button>
            </section>

            <section className="rail-card">
              <div className="rail-heading"><div><p className="eyebrow">VERBINDUNGEN</p><h2>Integrationen</h2></div><Bot size={18} /></div>
              <div className="integration-list">
                {integrations.map((item) => (
                  <div key={item.name}>
                    <span className="integration-icon"><item.icon size={16} /></span>
                    <span><strong>{item.name}</strong><small>{item.detail}</small></span>
                    <i className={`connection ${item.state}`} />
                  </div>
                ))}
              </div>
            </section>

            <section className="rail-card" id="systems">
              <div className="rail-heading"><div><p className="eyebrow">SYSTEM HEALTH</p><h2>Alles im grünen Bereich</h2></div><Zap size={18} /></div>
              <div className="health-ring"><div><strong>98</strong><span>%</span></div></div>
              <div className="health-stats"><span><i />App<small>Online</small></span><span><i />Daten<small>Gesichert</small></span></div>
            </section>
          </aside>
        </div>

        <nav className="mobile-nav" aria-label="Mobile Navigation">
          {[
            { label: "Home", icon: Home, target: "/" },
            { label: "Aufgaben", icon: ListTodo, target: "/tasks" },
            { label: "Erfassen", icon: Plus, target: "capture" },
            { label: "Counter", icon: Gauge, target: "/counter" },
            { label: "Mehr", icon: Menu, target: "menu" },
          ].map((item) => (
            <button
              key={item.label}
              className={item.label === "Erfassen" ? "capture-nav" : item.target === "/" ? "active" : ""}
              onClick={() => item.target === "capture" ? openCapture("task") : item.target === "menu" ? setMobileMenu(true) : navigate(item.label, item.target)}
            >
              <item.icon size={19} /><span>{item.label}</span>
            </button>
          ))}
        </nav>
      </section>

      <CaptureCenter key={`dashboard-${captureType}-${captureOpen}`} open={captureOpen} initialType={captureType} onClose={() => setCaptureOpen(false)} />

      {notice && <div className="toast"><Check size={16} />{notice}</div>}
    </main>
  );
}

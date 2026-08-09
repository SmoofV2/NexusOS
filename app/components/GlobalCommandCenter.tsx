"use client";

import {
  Archive,
  Bell,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  FileUp,
  FolderKanban,
  Gauge,
  Home,
  History,
  ListTodo,
  LoaderCircle,
  Mic2,
  Plus,
  Search,
  Settings,
  Sparkles,
  TimerReset,
  Workflow,
  X,
} from "lucide-react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CaptureType } from "./CaptureCenter";

type SearchKind = "Bereich" | "Projekt" | "Aufgabe" | "Wissen" | "Termin" | "Aktion";

type SearchEntry = {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle: string;
  keywords: string;
  href?: string;
  command?: "capture-task" | "capture-knowledge" | "capture-project";
};

type ProjectResult = {
  id: string;
  name: string;
  area: string;
  status: string;
  nextStep: string;
};

type TaskResult = {
  id: string;
  title: string;
  projectName: string;
  priority: string;
  groupLabel: string;
  completed: boolean;
};

type KnowledgeResult = {
  id: string;
  title: string;
  type: string;
  area: string;
  content: string;
};

type CalendarResult = {
  id: string;
  title: string;
  startDate: string;
  startTime: string | null;
  allDay: boolean;
  eventType: string;
  projectName: string | null;
};

const sectionEntries: SearchEntry[] = [
  { id: "section-home", kind: "Bereich", title: "Übersicht", subtitle: "Dashboard und Tagesfokus", keywords: "home dashboard start heute", href: "/" },
  { id: "section-today", kind: "Bereich", title: "Heute & Woche", subtitle: "Tagesfokus und Wochenüberblick", keywords: "heute woche kalender fokus planung", href: "/today" },
  { id: "section-calendar", kind: "Bereich", title: "Kalender", subtitle: "Exakte Termine und Zeitblöcke", keywords: "kalender termin datum zeit erinnerung planung ics", href: "/calendar" },
  { id: "section-projects", kind: "Bereich", title: "Projekte", subtitle: "Vorhaben, Fortschritt und nächste Schritte", keywords: "projekt work hub roadmap", href: "/projects" },
  { id: "section-tasks", kind: "Bereich", title: "Aufgaben", subtitle: "Fokus, Inbox und offene Schritte", keywords: "tasks todo heute inbox", href: "/tasks" },
  { id: "section-counter", kind: "Bereich", title: "Pfand-Counter", subtitle: "Flaschen, Wert und Data-Jar-Verlauf", keywords: "counter pfand flaschen data jar", href: "/counter" },
  { id: "section-knowledge", kind: "Bereich", title: "Wissen", subtitle: "Notizen, Ideen und Entscheidungen", keywords: "knowledge brain notizen ideen", href: "/knowledge" },
  { id: "section-finance", kind: "Bereich", title: "Finanzen", subtitle: "Werte und finanzielle Übersicht", keywords: "finance geld wert budget", href: "/finance" },
  { id: "section-review", kind: "Bereich", title: "Weekly Review", subtitle: "Sammeln, entscheiden und planen", keywords: "review woche rhythmus", href: "/review" },
  { id: "section-systems", kind: "Bereich", title: "Systeme", subtitle: "Integrationen und Systemstatus", keywords: "system integration status", href: "/systems" },
  { id: "section-notifications", kind: "Bereich", title: "Mitteilungen", subtitle: "Aufgaben-, Review- und Systemhinweise", keywords: "benachrichtigung mitteilung hinweis alarm reminder", href: "/notifications" },
  { id: "section-automations", kind: "Bereich", title: "Automationen", subtitle: "Regeln, Verbindungen und Ereignisse", keywords: "automation regel workflow webhook ereignis shortcut siri", href: "/automations" },
  { id: "section-import", kind: "Bereich", title: "Datenimport", subtitle: "NEXUS-Backups sicher prüfen und übernehmen", keywords: "daten import json backup migration wiederherstellen", href: "/import" },
  { id: "section-changelog", kind: "Bereich", title: "Changelog", subtitle: "Tätigkeiten und NEXUS-Änderungen", keywords: "changelog aktivitäten tätigkeiten version verlauf", href: "/changelog" },
  { id: "section-backups", kind: "Bereich", title: "Backups", subtitle: "Gespeicherte Stände und Export", keywords: "backup sicherung wiederherstellung export", href: "/backups" },
  { id: "section-settings", kind: "Bereich", title: "Einstellungen", subtitle: "NEXUS anpassen und verwalten", keywords: "settings einstellungen farben", href: "/settings" },
];

const actionEntries: SearchEntry[] = [
  { id: "action-task", kind: "Aktion", title: "Neue Aufgabe", subtitle: "Direkt im Capture Center erfassen", keywords: "neu aufgabe task todo erfassen", command: "capture-task" },
  { id: "action-knowledge", kind: "Aktion", title: "Neue Notiz", subtitle: "Idee oder Wissen festhalten", keywords: "neu notiz wissen idee erfassen", command: "capture-knowledge" },
  { id: "action-project", kind: "Aktion", title: "Neues Projekt", subtitle: "Ein neues Vorhaben anlegen", keywords: "neu projekt vorhaben anlegen", command: "capture-project" },
  { id: "action-pfand", kind: "Aktion", title: "Pfand dazu", subtitle: "Siri-Kurzbefehl starten", keywords: "pfand flasche siri shortcut", href: "shortcuts://run-shortcut?name=Pfand%20dazu" },
  { id: "action-review", kind: "Aktion", title: "Weekly Review starten", subtitle: "Die aktuelle Woche klären", keywords: "review starten woche planen", href: "/review" },
  { id: "action-calendar", kind: "Aktion", title: "Termin planen", subtitle: "Kalender öffnen und Zeit festlegen", keywords: "termin kalender datum zeit planen neu", href: "/calendar" },
  { id: "action-backup", kind: "Aktion", title: "Backup Center öffnen", subtitle: "Neuen Systemstand sichern", keywords: "backup erstellen sicherung", href: "/backups" },
  { id: "action-import", kind: "Aktion", title: "Backup-Datei importieren", subtitle: "Datei prüfen oder sicher wiederherstellen", keywords: "daten import json backup datei migration", href: "/import" },
];

function normalize(value: string) {
  return value.toLocaleLowerCase("de-DE").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function EntryIcon({ entry }: { entry: SearchEntry }) {
  if (entry.command === "capture-task") return <ListTodo size={18} />;
  if (entry.command === "capture-knowledge") return <BookOpen size={18} />;
  if (entry.command === "capture-project") return <FolderKanban size={18} />;
  if (entry.id === "action-pfand") return <Mic2 size={18} />;
  if (entry.id === "action-review" || entry.id === "section-review") return <TimerReset size={18} />;
  if (entry.id === "action-calendar") return <CalendarDays size={18} />;
  if (entry.id === "action-backup" || entry.id === "section-backups") return <Archive size={18} />;
  if (entry.id === "action-import" || entry.id === "section-import") return <FileUp size={18} />;
  if (entry.id === "section-home") return <Home size={18} />;
  if (entry.id === "section-today") return <CalendarCheck2 size={18} />;
  if (entry.id === "section-calendar") return <CalendarDays size={18} />;
  if (entry.id === "section-changelog") return <History size={18} />;
  if (entry.id === "section-notifications") return <Bell size={18} />;
  if (entry.id === "section-automations") return <Workflow size={18} />;
  if (entry.id === "section-counter") return <Gauge size={18} />;
  if (entry.id === "section-settings") return <Settings size={18} />;
  if (entry.kind === "Projekt") return <FolderKanban size={18} />;
  if (entry.kind === "Aufgabe") return <ListTodo size={18} />;
  if (entry.kind === "Wissen") return <BookOpen size={18} />;
  if (entry.kind === "Termin") return <CalendarDays size={18} />;
  return <Sparkles size={18} />;
}

export function GlobalCommandCenter({
  onCapture,
  placeholder = "In NEXUS suchen …",
}: {
  onCapture: (type: CaptureType) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [dynamicEntries, setDynamicEntries] = useState<SearchEntry[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const openCommandCenter = useCallback(() => {
    if (!loaded) {
      setLoading(true);
      setLoadError("");
    }
    setOpen(true);
  }, [loaded]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openCommandCenter();
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [openCommandCenter]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open || loaded) return;
    let cancelled = false;

    Promise.allSettled([
      fetch("/api/projects").then((response) => response.ok ? response.json() : Promise.reject()),
      fetch("/api/tasks").then((response) => response.ok ? response.json() : Promise.reject()),
      fetch("/api/knowledge").then((response) => response.ok ? response.json() : Promise.reject()),
      fetch("/api/calendar").then((response) => response.ok ? response.json() : Promise.reject()),
    ]).then((responses) => {
      if (cancelled) return;
      const entries: SearchEntry[] = [];
      const [projectsResponse, tasksResponse, knowledgeResponse, calendarResponse] = responses;

      if (projectsResponse.status === "fulfilled") {
        const projects = (projectsResponse.value as { projects?: ProjectResult[] }).projects ?? [];
        entries.push(...projects.map((project) => ({
          id: `project-${project.id}`,
          kind: "Projekt" as const,
          title: project.name,
          subtitle: `${project.area} · ${project.status} · ${project.nextStep}`,
          keywords: `${project.area} ${project.status} ${project.nextStep}`,
          href: `/projects/${project.id}`,
        })));
      }

      if (tasksResponse.status === "fulfilled") {
        const tasks = (tasksResponse.value as { tasks?: TaskResult[] }).tasks ?? [];
        entries.push(...tasks.map((task) => ({
          id: `task-${task.id}`,
          kind: "Aufgabe" as const,
          title: task.title,
          subtitle: `${task.projectName || "Inbox"} · ${task.groupLabel} · ${task.priority}${task.completed ? " · Erledigt" : ""}`,
          keywords: `${task.projectName} ${task.groupLabel} ${task.priority} ${task.completed ? "erledigt" : "offen"}`,
          href: "/tasks",
        })));
      }

      if (knowledgeResponse.status === "fulfilled") {
        const items = (knowledgeResponse.value as { items?: KnowledgeResult[] }).items ?? [];
        entries.push(...items.map((item) => ({
          id: `knowledge-${item.id}`,
          kind: "Wissen" as const,
          title: item.title,
          subtitle: `${item.type} · ${item.area}`,
          keywords: `${item.type} ${item.area} ${item.content}`,
          href: "/knowledge",
        })));
      }

      if (calendarResponse.status === "fulfilled") {
        const calendarEvents = (calendarResponse.value as { events?: CalendarResult[] }).events ?? [];
        entries.push(...calendarEvents.map((event) => ({
          id: `calendar-${event.id}`,
          kind: "Termin" as const,
          title: event.title,
          subtitle: `${event.startDate} · ${event.allDay ? "Ganztägig" : event.startTime} · ${event.projectName || event.eventType}`,
          keywords: `${event.title} ${event.startDate} ${event.eventType} ${event.projectName || ""} kalender termin`,
          href: "/calendar",
        })));
      }

      if (responses.every((response) => response.status === "rejected")) {
        setLoadError("Datenquellen sind gerade nicht erreichbar. Bereiche und Schnellaktionen bleiben verfügbar.");
      }
      setDynamicEntries(entries);
      setLoaded(true);
      setLoading(false);
    });

    return () => { cancelled = true; };
  }, [loaded, open]);

  const results = useMemo(() => {
    const allEntries = [...actionEntries, ...sectionEntries, ...dynamicEntries];
    const normalizedQuery = normalize(query.trim());
    if (!normalizedQuery) return actionEntries;
    const terms = normalizedQuery.split(/\s+/).filter(Boolean);
    return allEntries
      .filter((entry) => {
        const haystack = normalize(`${entry.title} ${entry.subtitle} ${entry.keywords} ${entry.kind}`);
        return terms.every((term) => haystack.includes(term));
      })
      .sort((left, right) => {
        const leftTitle = normalize(left.title);
        const rightTitle = normalize(right.title);
        const leftStarts = leftTitle.startsWith(normalizedQuery) ? 1 : 0;
        const rightStarts = rightTitle.startsWith(normalizedQuery) ? 1 : 0;
        return rightStarts - leftStarts || left.title.localeCompare(right.title, "de");
      })
      .slice(0, 12);
  }, [dynamicEntries, query]);

  function close() {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
  }

  function activate(entry: SearchEntry) {
    if (entry.command) {
      const type: CaptureType = entry.command === "capture-project"
        ? "project"
        : entry.command === "capture-knowledge" ? "knowledge" : "task";
      close();
      onCapture(type);
      return;
    }
    if (entry.href) {
      close();
      window.location.assign(entry.href);
    }
  }

  function handleInputKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => Math.min(current + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
    } else if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      activate(results[activeIndex]);
    }
  }

  return (
    <>
      <button className="search-box command-search-trigger" onClick={openCommandCenter} aria-label="NEXUS Suche und Command Center öffnen" aria-haspopup="dialog">
        <Search size={17} />
        <span>{placeholder}</span>
        <kbd>⌘ K</kbd>
      </button>

      {open && (
        <div className="modal-shell command-shell" role="dialog" aria-modal="true" aria-label="NEXUS Suche und Command Center">
          <button className="modal-backdrop" onClick={close} aria-label="Command Center schließen" />
          <section className="command-modal">
            <header className="command-header">
              <Search size={20} />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
                onKeyDown={handleInputKeyDown}
                placeholder="Projekt, Aufgabe, Notiz oder Befehl …"
                aria-label="NEXUS global durchsuchen"
                aria-controls="nexus-command-results"
                aria-activedescendant={results[activeIndex] ? `command-${results[activeIndex].id}` : undefined}
              />
              {loading ? <LoaderCircle className="spinner-icon" size={18} /> : query ? <button onClick={() => { setQuery(""); setActiveIndex(0); }} aria-label="Suche leeren"><X size={17} /></button> : <kbd>ESC</kbd>}
            </header>

            <div className="command-summary">
              <span>{query ? "Suchergebnisse" : "Schnellaktionen"}</span>
              <small>{query ? `${results.length} Treffer` : "Mit ↑ ↓ und Enter bedienen"}</small>
            </div>

            <div className="command-results" id="nexus-command-results" role="listbox" aria-label={query ? "Suchergebnisse" : "Schnellaktionen"}>
              {results.map((entry, index) => (
                <button
                  id={`command-${entry.id}`}
                  key={entry.id}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={index === activeIndex ? "active" : ""}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => activate(entry)}
                >
                  <span className="command-result-icon"><EntryIcon entry={entry} /></span>
                  <span className="command-result-copy"><strong>{entry.title}</strong><small>{entry.subtitle}</small></span>
                  <em>{entry.kind}</em>
                </button>
              ))}
              {!results.length && !loading && (
                <div className="command-empty"><Search size={23} /><strong>Nichts gefunden</strong><span>Versuche einen kürzeren Begriff oder starte direkt eine neue Erfassung.</span><button onClick={() => activate(actionEntries[0])}><Plus size={16} /> Aufgabe erfassen</button></div>
              )}
            </div>

            {loadError && <p className="command-error">{loadError}</p>}
            <footer className="command-footer"><span><kbd>↑</kbd><kbd>↓</kbd> auswählen</span><span><kbd>↵</kbd> öffnen</span><span><kbd>esc</kbd> schließen</span></footer>
          </section>
        </div>
      )}
    </>
  );
}

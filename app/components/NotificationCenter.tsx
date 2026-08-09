"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- NEXUS keeps full-document navigation consistent across all workspaces. */

import {
  Bell,
  BellRing,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Database,
  Gauge,
  FileUp,
  ListTodo,
  LoaderCircle,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  TimerReset,
  Workflow,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NexusShell } from "./NexusShell";

type TaskRecord = {
  id: string;
  title: string;
  projectName: string;
  priority: string;
  groupLabel: string;
  completed: boolean;
};

type ReviewSession = {
  status: "In Arbeit" | "Abgeschlossen";
  completedSteps: string[];
  goals: [string, string, string];
  nextAction: string;
};

type CounterSummary = {
  currentCount: number;
  sync: { status: string; message: string };
};

type NotificationPreferences = {
  tasks: boolean;
  review: boolean;
  system: boolean;
  counter: boolean;
  dailyTime: string;
};

type NexusNotice = {
  id: string;
  title: string;
  detail: string;
  meta: string;
  href: string;
  tone: "accent" | "warning" | "positive" | "neutral";
  icon: typeof Bell;
};

const defaultPreferences: NotificationPreferences = {
  tasks: true,
  review: true,
  system: true,
  counter: true,
  dailyTime: "09:00",
};

function localWeekKey(date = new Date()) {
  const localDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = localDate.getUTCDay() || 7;
  localDate.setUTCDate(localDate.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(localDate.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((localDate.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${localDate.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function initialPreferences() {
  if (typeof window === "undefined") return defaultPreferences;
  try {
    const saved = JSON.parse(window.localStorage.getItem("nexus-notification-preferences") || "null") as Partial<NotificationPreferences> | null;
    return saved ? { ...defaultPreferences, ...saved } : defaultPreferences;
  } catch {
    return defaultPreferences;
  }
}

function initialReadIds() {
  if (typeof window === "undefined") return [];
  try {
    const saved = JSON.parse(window.localStorage.getItem("nexus-read-notifications") || "[]") as unknown;
    return Array.isArray(saved) ? saved.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

function initialPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export function NotificationCenter() {
  const [preferences, setPreferences] = useState<NotificationPreferences>(initialPreferences);
  const [readIds, setReadIds] = useState<string[]>(initialReadIds);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(initialPermission);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [review, setReview] = useState<ReviewSession | null>(null);
  const [counter, setCounter] = useState<CounterSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    window.localStorage.setItem("nexus-notification-preferences", JSON.stringify(preferences));
  }, [preferences]);

  useEffect(() => {
    window.localStorage.setItem("nexus-read-notifications", JSON.stringify(readIds.slice(-80)));
  }, [readIds]);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      fetch("/api/tasks").then((response) => response.ok ? response.json() : Promise.reject()),
      fetch(`/api/reviews?period=${encodeURIComponent(localWeekKey())}`).then((response) => response.ok ? response.json() : Promise.reject()),
      fetch("/api/counters/pfand").then((response) => response.ok ? response.json() : Promise.reject()),
    ]).then(([taskResponse, reviewResponse, counterResponse]) => {
      if (cancelled) return;
      if (taskResponse.status === "fulfilled") setTasks((taskResponse.value as { tasks?: TaskRecord[] }).tasks ?? []);
      if (reviewResponse.status === "fulfilled") setReview((reviewResponse.value as { review?: ReviewSession }).review ?? null);
      if (counterResponse.status === "fulfilled") setCounter((counterResponse.value as { counter?: CounterSummary }).counter ?? null);
      if ([taskResponse, reviewResponse, counterResponse].every((response) => response.status === "rejected")) setError("NEXUS-Hinweise konnten gerade nicht geladen werden.");
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const notices = useMemo<NexusNotice[]>(() => {
    const result: NexusNotice[] = [];
    const todayTasks = tasks.filter((task) => task.groupLabel === "Heute" && !task.completed);
    const weekTasks = tasks.filter((task) => task.groupLabel === "Diese Woche" && !task.completed);

    if (preferences.tasks && todayTasks.length) result.push({
      id: `today-${todayTasks.length}`,
      title: `${todayTasks.length} Fokus-Aufgabe${todayTasks.length === 1 ? "" : "n"} für heute`,
      detail: todayTasks.slice(0, 2).map((task) => task.title).join(" · "),
      meta: todayTasks.length > 3 ? "Fokuslimit überschritten" : "Tagesfokus",
      href: "/today",
      tone: todayTasks.length > 3 ? "warning" : "accent",
      icon: Target,
    });

    if (preferences.tasks && weekTasks.length) result.push({
      id: `week-${weekTasks.length}`,
      title: `${weekTasks.length} Aufgabe${weekTasks.length === 1 ? "" : "n"} im Planungspool`,
      detail: "Diese Aufgaben haben noch keinen genauen Tag.",
      meta: "Diese Woche",
      href: "/today",
      tone: "neutral",
      icon: CalendarDays,
    });

    if (preferences.review && review?.status !== "Abgeschlossen") {
      const completed = review?.completedSteps.length ?? 0;
      result.push({
        id: `review-${completed}`,
        title: completed ? `Weekly Review bei ${completed}/5 Schritten` : "Weekly Review ist noch offen",
        detail: review?.nextAction || "Engpass, Ergebnisse und nächsten Schritt für diese Woche festlegen.",
        meta: "Review",
        href: "/review",
        tone: "accent",
        icon: TimerReset,
      });
    }

    if (preferences.counter && counter && counter.sync.status !== "Synchron") result.push({
      id: `counter-${counter.sync.status}`,
      title: "Pfand-Abgleich prüfen",
      detail: counter.sync.message,
      meta: `${counter.currentCount} Flaschen`,
      href: "/counter",
      tone: "warning",
      icon: Gauge,
    });

    if (preferences.system) result.push({
      id: "system-v14",
      title: "NEXUS wurde auf V14 erweitert",
      detail: "Mitteilungen sind jetzt aus Aufgaben, Review und Counter abgeleitet.",
      meta: "System · Neu",
      href: "/changelog",
      tone: "positive",
      icon: Sparkles,
    });
    return result;
  }, [counter, preferences, review, tasks]);

  const unread = notices.filter((item) => !readIds.includes(item.id));

  function updatePreference(key: keyof NotificationPreferences, value: boolean | string) {
    setPreferences((current) => ({ ...current, [key]: value }));
  }

  function markRead(id: string) {
    setReadIds((current) => current.includes(id) ? current : [...current, id]);
  }

  function markAllRead() {
    setReadIds((current) => [...new Set([...current, ...notices.map((item) => item.id)])]);
  }

  async function enableBrowserNotifications() {
    if (!("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      new Notification("NEXUS Mitteilungen sind aktiv", { body: "Dieses Gerät kann Hinweise von NEXUS anzeigen.", icon: "/nexus-icon-192.png" });
      setNotice("Browser-Mitteilungen wurden auf diesem Gerät aktiviert.");
      window.setTimeout(() => setNotice(""), 2600);
    }
  }

  function sendTestNotification() {
    if (permission !== "granted") return;
    new Notification("NEXUS Test", { body: unread.length ? `${unread.length} ungelesene Hinweise warten.` : "Alles ist gelesen und ruhig.", icon: "/nexus-icon-192.png" });
    setNotice("Test-Mitteilung wurde gesendet.");
    window.setTimeout(() => setNotice(""), 2200);
  }

  return (
    <NexusShell active="notifications">
      <div className="module-page notification-page">
        <div className="module-breadcrumb"><a href="/">NEXUS</a><ChevronRight size={12} /><a href="/systems">Systeme</a><ChevronRight size={12} /><span>Mitteilungen</span></div>
        <header className="module-hero"><div className="module-title-group"><span className="module-page-icon"><BellRing size={24} /></span><div><p className="eyebrow">NOTIFICATION CENTER</p><h1>Mitteilungen</h1><p>Wichtige Hinweise aus Aufgaben, Review und Counter — ohne unnötigen Lärm.</p></div></div>{unread.length > 0 && <button className="module-secondary-action" onClick={markAllRead}><Check size={15} />Alle gelesen</button>}</header>

        <nav className="system-submenu" aria-label="System-Untermenü"><a href="/systems"><Database size={15} />Systemübersicht</a><a className="active" href="/notifications" aria-current="page"><Bell size={15} />Mitteilungen</a><a href="/automations"><Workflow size={15} />Automationen</a><a href="/import"><FileUp size={15} />Datenimport</a><a href="/changelog"><Clock3 size={15} />Changelog</a></nav>

        <section className="module-stat-strip">
          <article className="stat-accent"><span><Bell size={17} /></span><div><small>Ungelesen</small><strong>{unread.length}</strong><p>Aktuell relevant</p></div></article>
          <article><span><ListTodo size={17} /></span><div><small>Aufgabenhinweise</small><strong>{notices.filter((item) => item.href === "/today").length}</strong><p>Heute und diese Woche</p></div></article>
          <article><span><TimerReset size={17} /></span><div><small>Review</small><strong>{review?.status === "Abgeschlossen" ? "Fertig" : "Offen"}</strong><p>Aktuelle Woche</p></div></article>
          <article className="stat-green"><span><ShieldCheck size={17} /></span><div><small>Browser</small><strong>{permission === "granted" ? "Aktiv" : permission === "denied" ? "Blockiert" : "Optional"}</strong><p>Nur dieses Gerät</p></div></article>
        </section>

        {error && <p className="module-hint module-error"><ShieldCheck size={14} />{error}</p>}

        <section className="notification-layout">
          <article className="notification-feed">
            <div className="module-card-title"><div><p className="eyebrow">POSTEINGANG</p><h2>Was Aufmerksamkeit braucht</h2></div><span>{unread.length} neu</span></div>
            {loading ? <div className="module-empty"><LoaderCircle className="spinner-icon" size={24} /><strong>Hinweise werden geladen</strong></div> : notices.length ? notices.map((item) => {
              const isRead = readIds.includes(item.id);
              return <div className={`notification-row tone-${item.tone}${isRead ? " read" : ""}`} key={item.id}>
                <span><item.icon size={18} /></span><a href={item.href} onClick={() => markRead(item.id)}><small>{item.meta}</small><strong>{item.title}</strong><p>{item.detail}</p></a><button onClick={() => markRead(item.id)} disabled={isRead} aria-label={`${item.title} als gelesen markieren`}>{isRead ? <CheckCircle2 size={16} /> : <span />}</button>
              </div>;
            }) : <div className="module-empty"><CheckCircle2 size={25} /><strong>Alles ruhig</strong><p>Es gibt gerade keine aktiven Hinweise.</p></div>}
          </article>

          <aside className="notification-settings">
            <div className="notification-device-card"><span><BellRing size={20} /></span><p className="eyebrow">DIESES GERÄT</p><h3>Browser-Mitteilungen</h3><p>{permission === "granted" ? "NEXUS darf auf diesem Gerät Hinweise anzeigen." : permission === "denied" ? "Benachrichtigungen sind in den Browser-Einstellungen blockiert." : permission === "unsupported" ? "Dieser Browser unterstützt keine direkten Mitteilungen." : "Aktiviere Hinweise nur, wenn du sie auf diesem Gerät wirklich möchtest."}</p>{permission === "granted" ? <button onClick={sendTestNotification}>Test-Mitteilung senden</button> : permission === "default" ? <button onClick={enableBrowserNotifications}>Mitteilungen aktivieren</button> : null}</div>

            <article className="notification-preferences"><div className="module-card-title"><div><p className="eyebrow">REGELN</p><h2>Was angezeigt wird</h2></div><Settings size={17} /></div>
              {([[
                "tasks", "Aufgaben & Fokus", "Offene Aufgaben für heute und diese Woche"
              ], ["review", "Weekly Review", "Offener Review und Wochenentscheidungen"], ["counter", "Pfand-Synchronisierung", "Nur wenn der Abgleich Aufmerksamkeit braucht"], ["system", "Systemänderungen", "Neue Funktionen und wichtige Systemhinweise"]] as Array<[keyof NotificationPreferences, string, string]>).map(([key, label, detail]) => <button type="button" className={`notification-toggle${preferences[key] ? " active" : ""}`} aria-pressed={Boolean(preferences[key])} onClick={() => updatePreference(key, !preferences[key])} key={key}><span><strong>{label}</strong><small>{detail}</small></span><i /></button>)}
              <div className="notification-time"><span><strong>Bevorzugte Uhrzeit</strong><small>Vorbereitung für geplante Push-Erinnerungen</small></span><input aria-label="Bevorzugte Uhrzeit" type="time" value={preferences.dailyTime} onChange={(event) => updatePreference("dailyTime", event.target.value)} /></div>
            </article>
          </aside>
        </section>
        <p className="module-hint"><ShieldCheck size={14} />Mitteilungsregeln und Lesestatus werden nur auf diesem Gerät gespeichert. Hintergrund-Push folgt in der Automationsphase.</p>
      </div>
      {notice && <div className="toast"><Check size={16} />{notice}</div>}
    </NexusShell>
  );
}

"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- NEXUS keeps full-document navigation consistent across all workspaces. */

import {
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Inbox,
  Plus,
  RotateCcw,
  ShieldCheck,
  Target,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { openNexusCapture } from "./CaptureCenter";
import { NexusShell } from "./NexusShell";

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

type CalendarRecord = {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
  eventType: string;
  projectName: string | null;
};

function longDate(date: Date) {
  return new Intl.DateTimeFormat("de-DE", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateFromEvent(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "short" }).format(new Date(year, month - 1, day));
}

export function TodayCenter() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<string[]>([]);
  const now = useMemo(() => new Date(), []);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now);
    day.setDate(now.getDate() + index);
    return day;
  }), [now]);

  useEffect(() => {
    let cancelled = false;
    const rangeStart = localDateKey(now);
    const rangeEnd = localDateKey(weekDays[6]);
    Promise.all([
      fetch("/api/tasks").then(async (response) => {
        const data = await response.json() as { tasks?: TaskRecord[]; error?: string };
        if (!response.ok || !data.tasks) throw new Error(data.error || "Aufgaben nicht verfügbar");
        return data.tasks;
      }),
      fetch(`/api/calendar?start=${rangeStart}&end=${rangeEnd}`).then(async (response) => {
        const data = await response.json() as { events?: CalendarRecord[] };
        return response.ok ? data.events ?? [] : [];
      }),
    ])
      .then(([loadedTasks, loadedEvents]) => {
        if (!cancelled) {
          setTasks(loadedTasks);
          setCalendarEvents(loadedEvents);
        }
      })
      .catch((requestError) => !cancelled && setError(requestError instanceof Error ? requestError.message : "Aufgaben nicht verfügbar"))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [now, weekDays]);

  async function toggleTask(task: TaskRecord) {
    if (saving.includes(task.id)) return;
    const completed = !task.completed;
    setSaving((current) => [...current, task.id]);
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, completed } : item));
    setError("");
    try {
      const response = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, completed }),
      });
      const data = await response.json() as { task?: TaskRecord; error?: string };
      if (!response.ok || !data.task) throw new Error(data.error || "Aufgabe konnte nicht aktualisiert werden");
      setTasks((current) => current.map((item) => item.id === task.id ? data.task as TaskRecord : item));
    } catch (requestError) {
      setTasks((current) => current.map((item) => item.id === task.id ? task : item));
      setError(requestError instanceof Error ? requestError.message : "Aufgabe konnte nicht aktualisiert werden");
    } finally {
      setSaving((current) => current.filter((id) => id !== task.id));
    }
  }

  const todayTasks = tasks.filter((task) => task.groupLabel === "Heute" && !task.completed);
  const weekTasks = tasks.filter((task) => task.groupLabel === "Diese Woche" && !task.completed);
  const waitingTasks = tasks.filter((task) => task.groupLabel === "Wartet" && !task.completed);
  const completedToday = tasks.filter((task) => task.groupLabel === "Heute" && task.completed).length;
  const focusTasks = todayTasks.slice(0, 3);
  const focusPercent = Math.min(100, Math.round((focusTasks.length / 3) * 100));
  const todayKey = localDateKey(now);
  const weekCalendarEvents = calendarEvents.filter((event) => event.endDate >= todayKey);

  return (
    <NexusShell active="today">
      <div className="module-page today-page">
        <div className="module-breadcrumb"><a href="/">NEXUS</a><ChevronRight size={12} /><span>Heute & Woche</span></div>
        <header className="module-hero today-hero">
          <div className="module-title-group">
            <span className="module-page-icon"><CalendarCheck2 size={24} /></span>
            <div><p className="eyebrow">TODAY HUB</p><h1>Heute & Woche</h1><p>{longDate(now)} · Klar sehen, was heute zählt und was danach kommt.</p></div>
          </div>
          <button className="primary-button module-primary" onClick={() => openNexusCapture("task")}><Plus size={17} />Aufgabe</button>
        </header>

        <section className="module-stat-strip">
          <article className="stat-accent"><span><Target size={17} /></span><div><small>Heute offen</small><strong>{todayTasks.length}</strong><p>Maximal drei im Fokus</p></div></article>
          <article><span><CalendarDays size={17} /></span><div><small>Termine</small><strong>{weekCalendarEvents.length}</strong><p>In den nächsten sieben Tagen</p></div></article>
          <article><span><Clock3 size={17} /></span><div><small>Wartet</small><strong>{waitingTasks.length}</strong><p>Bewusst geparkt</p></div></article>
          <article className="stat-green"><span><CheckCircle2 size={17} /></span><div><small>Heute erledigt</small><strong>{completedToday}</strong><p>Dauerhaft gespeichert</p></div></article>
        </section>

        {error && <p className="module-hint module-error"><ShieldCheck size={14} />{error}</p>}

        <section className="today-layout">
          <article className="today-focus-panel">
            <header><div><p className="eyebrow">TAGESFOKUS</p><h2>Die drei wichtigen Schritte</h2></div><span>{focusTasks.length}/3</span></header>
            <div className="today-focus-progress"><i style={{ width: `${focusPercent}%` }} /></div>
            {loading ? <div className="today-loading"><RotateCcw className="spinner-icon" size={20} />Heute wird vorbereitet</div> : focusTasks.length ? focusTasks.map((task, index) => (
              <div className="today-focus-task" key={task.id}>
                <button disabled={saving.includes(task.id)} onClick={() => toggleTask(task)} aria-label={`${task.title} als erledigt markieren`}>{index + 1}</button>
                <span><strong>{task.title}</strong><small>{task.projectName || "Inbox"} · {task.priority}</small></span>
                <em>{task.dueLabel}</em>
              </div>
            )) : <div className="today-empty"><CheckCircle2 size={25} /><strong>Heute ist alles klar.</strong><span>Lege nur dann eine Aufgabe an, wenn sie heute wirklich wichtig ist.</span><button onClick={() => openNexusCapture("task")}><Plus size={15} />Aufgabe erfassen</button></div>}
            {todayTasks.length > 3 && <a className="today-overflow-link" href="/tasks">{todayTasks.length - 3} weitere Aufgaben prüfen <ChevronRight size={14} /></a>}
          </article>

          <aside className="today-rhythm-panel">
            <p className="eyebrow">TAGESRHYTHMUS</p><h3>Ein ruhiger Ablauf</h3>
            <div><span>01</span><p><strong>Sammeln</strong><small>Neue Gedanken direkt erfassen</small></p></div>
            <div><span>02</span><p><strong>Fokussieren</strong><small>Höchstens drei Aufgaben wählen</small></p></div>
            <div><span>03</span><p><strong>Abschließen</strong><small>Am Abend kurz aufräumen</small></p></div>
            <a href="/calendar"><CalendarDays size={15} />Kalender öffnen</a>
          </aside>
        </section>

        <section className="week-center">
          <div className="module-card-title"><div><p className="eyebrow">WOCHENBLICK</p><h2>Die nächsten sieben Tage</h2></div><a href="/tasks">Alle Aufgaben <ChevronRight size={14} /></a></div>
          <div className="week-day-strip">
            {weekDays.map((day, index) => { const key = localDateKey(day); const dayEvents = calendarEvents.filter((event) => event.startDate <= key && event.endDate >= key); return <div className={index === 0 ? "active" : ""} key={day.toISOString()}><small>{new Intl.DateTimeFormat("de-DE", { weekday: "short" }).format(day)}</small><strong>{day.getDate()}</strong><span>{dayEvents.length ? `${dayEvents.length} Termin${dayEvents.length === 1 ? "" : "e"}` : index === 0 ? `${todayTasks.length} offen` : "frei planbar"}</span></div>; })}
          </div>
          <div className="today-calendar-preview"><header><div><p className="eyebrow">EXAKTE TERMINE</p><h3>Was zeitlich feststeht</h3></div><a href="/calendar">Kalender <ChevronRight size={13} /></a></header>{weekCalendarEvents.length ? <div>{weekCalendarEvents.slice(0, 3).map((event) => <a href="/calendar" key={event.id}><span><strong>{dateFromEvent(event.startDate)}</strong><small>{event.allDay ? "Ganztägig" : `${event.startTime}–${event.endTime}`}</small></span><p><strong>{event.title}</strong><small>{event.eventType}{event.projectName ? ` · ${event.projectName}` : ""}</small></p><ChevronRight size={13} /></a>)}</div> : <p className="today-calendar-empty"><CalendarDays size={17} />Noch keine festen Termine in den nächsten sieben Tagen.<a href="/calendar">Termin anlegen</a></p>}</div>
          <div className="week-plan-grid">
            <article><span><Target size={17} /></span><div><small>HEUTE</small><strong>{todayTasks.length ? `${todayTasks.length} konkrete Schritte` : "Kein offener Schritt"}</strong><p>Heute bleibt bewusst auf höchstens drei Fokus-Aufgaben begrenzt.</p></div></article>
            <article><span><CalendarDays size={17} /></span><div><small>PLANUNGSPOOL</small><strong>{weekTasks.length ? `${weekTasks.length} Aufgaben einplanen` : "Wochenpool ist leer"}</strong><p>Diese Aufgaben haben noch keinen genauen Tag und werden im Review verteilt.</p></div></article>
            <article><span><Inbox size={17} /></span><div><small>WARTET</small><strong>{waitingTasks.length ? `${waitingTasks.length} bewusst geparkt` : "Nichts blockiert"}</strong><p>Wartende Aufgaben belasten den Tagesfokus nicht.</p></div></article>
          </div>
        </section>
      </div>
    </NexusShell>
  );
}

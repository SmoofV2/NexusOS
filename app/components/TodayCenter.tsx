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
  TimerReset,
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

function longDate(date: Date) {
  return new Intl.DateTimeFormat("de-DE", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function TodayCenter() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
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
    fetch("/api/tasks")
      .then(async (response) => {
        const data = await response.json() as { tasks?: TaskRecord[]; error?: string };
        if (!response.ok || !data.tasks) throw new Error(data.error || "Aufgaben nicht verfügbar");
        if (!cancelled) setTasks(data.tasks);
      })
      .catch((requestError) => !cancelled && setError(requestError instanceof Error ? requestError.message : "Aufgaben nicht verfügbar"))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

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
          <article><span><CalendarDays size={17} /></span><div><small>Diese Woche</small><strong>{weekTasks.length}</strong><p>Noch ohne genauen Tag</p></div></article>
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
            <a href="/review"><TimerReset size={15} />Weekly Review öffnen</a>
          </aside>
        </section>

        <section className="week-center">
          <div className="module-card-title"><div><p className="eyebrow">WOCHENBLICK</p><h2>Die nächsten sieben Tage</h2></div><a href="/tasks">Alle Aufgaben <ChevronRight size={14} /></a></div>
          <div className="week-day-strip">
            {weekDays.map((day, index) => <div className={index === 0 ? "active" : ""} key={day.toISOString()}><small>{new Intl.DateTimeFormat("de-DE", { weekday: "short" }).format(day)}</small><strong>{day.getDate()}</strong><span>{index === 0 ? `${todayTasks.length} offen` : "frei planbar"}</span></div>)}
          </div>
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

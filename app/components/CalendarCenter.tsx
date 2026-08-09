"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- NEXUS uses reliable full-document navigation across workspaces. */

import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  ListPlus,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  Repeat2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { NexusShell } from "./NexusShell";

type CalendarEvent = {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
  eventType: string;
  projectId: string | null;
  projectName: string | null;
  location: string;
  notes: string;
  status: string;
  source: string;
  createdAt: string;
  updatedAt: string;
};

type Project = { id: string; name: string; status: string };

type EventDraft = {
  title: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  eventType: string;
  projectId: string;
  location: string;
  notes: string;
  status: string;
};

const weekdays = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const eventTypes = ["Termin", "Fokus", "Review", "Erinnerung"];

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(value: string, amount: number) {
  const date = dateFromKey(value);
  date.setDate(date.getDate() + amount);
  return dateKey(date);
}

function monthGrid(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - offset);
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

function emptyDraft(day = dateKey(new Date())): EventDraft {
  return {
    title: "",
    startDate: day,
    endDate: day,
    startTime: "09:00",
    endTime: "10:00",
    allDay: false,
    eventType: "Termin",
    projectId: "",
    location: "",
    notes: "",
    status: "Geplant",
  };
}

function eventDraft(event: CalendarEvent): EventDraft {
  return {
    title: event.title,
    startDate: event.startDate,
    endDate: event.endDate,
    startTime: event.startTime ?? "09:00",
    endTime: event.endTime ?? "10:00",
    allDay: event.allDay,
    eventType: event.eventType,
    projectId: event.projectId ?? "",
    location: event.location,
    notes: event.notes,
    status: event.status,
  };
}

function timeLabel(event: CalendarEvent) {
  if (event.allDay) return "Ganztägig";
  return `${event.startTime}–${event.endTime}`;
}

function fullDate(value: string) {
  return new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "short" }).format(dateFromKey(value));
}

function sortEvents(events: CalendarEvent[]) {
  return [...events].sort((a, b) => `${a.startDate} ${a.startTime ?? "00:00"}`.localeCompare(`${b.startDate} ${b.startTime ?? "00:00"}`));
}

function icsEscape(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function icsDate(value: string) {
  return value.replaceAll("-", "");
}

function icsDateTime(date: string, time: string | null) {
  return `${icsDate(date)}T${(time ?? "00:00").replace(":", "")}00`;
}

export function CalendarCenter() {
  const today = useMemo(() => dateKey(new Date()), []);
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteArmed, setDeleteArmed] = useState(false);
  const [draft, setDraft] = useState<EventDraft>(() => emptyDraft());
  const days = useMemo(() => monthGrid(month), [month]);
  const rangeStart = dateKey(days[0]);
  const rangeEnd = dateKey(days[days.length - 1]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`/api/calendar?start=${rangeStart}&end=${rangeEnd}`, { cache: "no-store" }).then(async (response) => {
        const data = await response.json() as { events?: CalendarEvent[]; error?: string };
        if (!response.ok || !data.events) throw new Error(data.error || "Kalender nicht verfügbar");
        return data.events;
      }),
      fetch("/api/projects").then(async (response) => {
        const data = await response.json() as { projects?: Project[] };
        return response.ok ? data.projects ?? [] : [];
      }),
    ]).then(([loadedEvents, loadedProjects]) => {
      if (cancelled) return;
      setEvents(sortEvents(loadedEvents));
      setProjects(loadedProjects);
      setError("");
    }).catch((loadError) => {
      if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Kalender nicht verfügbar");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [rangeEnd, rangeStart]);

  useEffect(() => {
    if (!editorOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [editorOpen]);

  const monthStart = dateKey(month);
  const monthEnd = dateKey(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const monthEvents = events.filter((event) => event.startDate <= monthEnd && event.endDate >= monthStart);
  const todayEvents = events.filter((event) => event.startDate <= today && event.endDate >= today);
  const nextEvent = events.find((event) => event.endDate >= today);
  const agenda = monthEvents.slice(0, 12);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  }

  function changeMonth(amount: number) {
    setLoading(true);
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  }

  function goToday() {
    const now = new Date();
    setLoading(true);
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  function openNew(day = today) {
    setEditingId(null);
    setDeleteArmed(false);
    setDraft(emptyDraft(day));
    setError("");
    setEditorOpen(true);
  }

  function openEvent(event: CalendarEvent) {
    setEditingId(event.id);
    setDeleteArmed(false);
    setDraft(eventDraft(event));
    setError("");
    setEditorOpen(true);
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/calendar", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, id: editingId || undefined }),
      });
      const data = await response.json() as { event?: CalendarEvent; error?: string };
      if (!response.ok || !data.event) throw new Error(data.error || "Termin konnte nicht gespeichert werden");
      setEvents((current) => sortEvents([
        ...current.filter((item) => item.id !== data.event!.id),
        ...(data.event!.startDate <= rangeEnd && data.event!.endDate >= rangeStart ? [data.event!] : []),
      ]));
      setEditorOpen(false);
      showNotice(editingId ? "Termin wurde aktualisiert." : "Termin wurde gespeichert.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Termin konnte nicht gespeichert werden");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent() {
    if (!editingId || saving) return;
    if (!deleteArmed) {
      setDeleteArmed(true);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/calendar?id=${encodeURIComponent(editingId)}`, { method: "DELETE" });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Termin konnte nicht gelöscht werden");
      setEvents((current) => current.filter((event) => event.id !== editingId));
      setEditorOpen(false);
      showNotice("Termin wurde gelöscht.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Termin konnte nicht gelöscht werden");
    } finally {
      setSaving(false);
    }
  }

  function exportMonth() {
    if (!monthEvents.length) {
      showNotice("In diesem Monat gibt es noch keine Termine zum Exportieren.");
      return;
    }
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const entries = monthEvents.flatMap((event) => {
      const dates = event.allDay
        ? [`DTSTART;VALUE=DATE:${icsDate(event.startDate)}`, `DTEND;VALUE=DATE:${icsDate(addDays(event.endDate, 1))}`]
        : [`DTSTART:${icsDateTime(event.startDate, event.startTime)}`, `DTEND:${icsDateTime(event.endDate, event.endTime)}`];
      return ["BEGIN:VEVENT", `UID:${event.id}@nexus-os`, `DTSTAMP:${stamp}`, ...dates, `SUMMARY:${icsEscape(event.title)}`, event.location ? `LOCATION:${icsEscape(event.location)}` : "", event.notes ? `DESCRIPTION:${icsEscape(event.notes)}` : "", "END:VEVENT"].filter(Boolean);
    });
    const content = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NEXUS OS//Calendar//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:NEXUS", ...entries, "END:VCALENDAR", ""].join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `nexus-kalender-${dateKey(month).slice(0, 7)}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showNotice("Kalenderdatei wurde vorbereitet.");
  }

  return (
    <NexusShell active="calendar">
      <div className="module-page calendar-page">
        <div className="module-breadcrumb"><a href="/">NEXUS</a><ChevronRight size={12} /><span>Kalender</span></div>
        <header className="module-hero calendar-hero">
          <div className="module-title-group"><span className="module-page-icon"><CalendarDays size={24} /></span><div><p className="eyebrow">CALENDAR CENTER</p><h1>Kalender</h1><p>Exakte Termine, Zeitblöcke und Erinnerungen — getrennt vom Aufgabenpool und überall nutzbar.</p></div></div>
          <button className="primary-button module-primary" onClick={() => openNew()}><Plus size={17} />Termin</button>
        </header>

        <section className="module-stat-strip">
          <article className="stat-accent"><span><CalendarDays size={17} /></span><div><small>Dieser Monat</small><strong>{monthEvents.length}</strong><p>exakte Einträge</p></div></article>
          <article><span><Clock3 size={17} /></span><div><small>Heute</small><strong>{todayEvents.length}</strong><p>Termine und Zeitblöcke</p></div></article>
          <article><span><Sparkles size={17} /></span><div><small>Als Nächstes</small><strong>{nextEvent?.startTime || (nextEvent ? "Tag" : "Frei")}</strong><p>{nextEvent?.title ?? "kein Termin"}</p></div></article>
          <article className="stat-green"><span><Repeat2 size={17} /></span><div><small>Gerätewechsel</small><strong>ICS</strong><p>Apple, Windows, Android, Linux</p></div></article>
        </section>

        {error && !editorOpen && <p className="module-hint module-error"><AlertTriangle size={14} />{error}</p>}

        <section className="calendar-layout">
          <article className="calendar-month-card">
            <header><div><button onClick={() => changeMonth(-1)} aria-label="Vorheriger Monat"><ChevronLeft size={17} /></button><button className="calendar-today-button" onClick={goToday}>Heute</button><button onClick={() => changeMonth(1)} aria-label="Nächster Monat"><ChevronRight size={17} /></button></div><h2>{new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" }).format(month)}</h2><button className="calendar-export" onClick={exportMonth}><Download size={14} />Monat exportieren</button></header>
            <div className="calendar-weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
            {loading ? <div className="calendar-loading"><LoaderCircle className="spinner-icon" size={24} />Kalender wird geladen</div> : <div className="calendar-grid">{days.map((day) => {
              const key = dateKey(day);
              const dayEvents = events.filter((event) => event.startDate <= key && event.endDate >= key);
              const outside = day.getMonth() !== month.getMonth();
              return <div className={`calendar-day${outside ? " outside" : ""}${key === today ? " today" : ""}`} key={key}><button className="calendar-day-number" onClick={() => openNew(key)} aria-label={`Termin am ${fullDate(key)} hinzufügen`}>{day.getDate()}</button><div>{dayEvents.slice(0, 3).map((event) => <button className={`calendar-event-pill type-${event.eventType.toLowerCase()}`} key={event.id} onClick={() => openEvent(event)}><i />{event.startTime && <time>{event.startTime}</time>}<span>{event.title}</span></button>)}{dayEvents.length > 3 && <button className="calendar-more" onClick={() => openEvent(dayEvents[3])}>+{dayEvents.length - 3} weitere</button>}</div></div>;
            })}</div>}
          </article>

          <aside className="calendar-agenda">
            <div className="module-card-title"><div><p className="eyebrow">MONATSAGENDA</p><h2>Termine im Überblick</h2></div><ListPlus size={17} /></div>
            {agenda.length ? agenda.map((event) => <button className={`agenda-event type-${event.eventType.toLowerCase()}`} onClick={() => openEvent(event)} key={event.id}><span><strong>{dateFromKey(event.startDate).getDate()}</strong><small>{new Intl.DateTimeFormat("de-DE", { month: "short" }).format(dateFromKey(event.startDate))}</small></span><div><small>{event.eventType} · {timeLabel(event)}</small><strong>{event.title}</strong><p>{event.projectName || event.location || event.status}</p></div><ChevronRight size={14} /></button>) : <div className="calendar-empty"><CalendarDays size={25} /><strong>Dieser Monat ist noch frei</strong><p>Lege einen Termin an oder behalte bewusst freie Zeit.</p><button onClick={() => openNew()}><Plus size={14} />Termin erstellen</button></div>}
            <div className="calendar-platform-card"><Smartphone size={18} /><p><strong>Plattformübergreifend</strong><small>Der Monats-Export erzeugt eine Kalenderdatei für Apple Kalender, Outlook, Google Kalender und andere Apps. Eine automatische Zwei-Wege-Synchronisierung folgt erst mit sicherem Kalenderzugang.</small></p></div>
          </aside>
        </section>

        <p className="module-hint"><ShieldCheck size={14} />Termine werden dauerhaft in NEXUS gespeichert und in neuen Backups mitgesichert.</p>
      </div>

      {editorOpen && <div className="calendar-editor-layer" role="presentation"><button className="calendar-editor-backdrop" aria-label="Terminfenster schließen" onClick={() => !saving && setEditorOpen(false)} /><form className="calendar-editor" onSubmit={saveEvent}><header><span><CalendarDays size={20} /></span><div><p className="eyebrow">{editingId ? "TERMIN BEARBEITEN" : "NEUER TERMIN"}</p><h2>{editingId ? draft.title || "Termin" : "Zeit verbindlich planen"}</h2></div><button type="button" onClick={() => setEditorOpen(false)} aria-label="Schließen"><X size={18} /></button></header><div className="calendar-editor-body"><label className="calendar-field calendar-title-field">Titel<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} maxLength={160} placeholder="Was findet statt?" required /></label><div className="calendar-type-picker" aria-label="Termintyp">{eventTypes.map((type) => <button type="button" className={draft.eventType === type ? `active type-${type.toLowerCase()}` : ""} onClick={() => setDraft({ ...draft, eventType: type })} key={type}>{type}</button>)}</div><button type="button" className={`calendar-all-day${draft.allDay ? " active" : ""}`} aria-pressed={draft.allDay} onClick={() => setDraft({ ...draft, allDay: !draft.allDay })}><span><strong>Ganztägig</strong><small>Keine feste Uhrzeit verwenden</small></span><i /></button><div className="calendar-date-fields"><label>Startdatum<input type="date" value={draft.startDate} onChange={(event) => setDraft({ ...draft, startDate: event.target.value, endDate: event.target.value > draft.endDate ? event.target.value : draft.endDate })} required /></label><label>Enddatum<input type="date" min={draft.startDate} value={draft.endDate} onChange={(event) => setDraft({ ...draft, endDate: event.target.value })} required /></label></div>{!draft.allDay && <div className="calendar-date-fields"><label>Von<input type="time" value={draft.startTime} onChange={(event) => setDraft({ ...draft, startTime: event.target.value })} required /></label><label>Bis<input type="time" value={draft.endTime} onChange={(event) => setDraft({ ...draft, endTime: event.target.value })} required /></label></div>}<div className="calendar-date-fields"><label>Projekt<select value={draft.projectId} onChange={(event) => setDraft({ ...draft, projectId: event.target.value })}><option value="">Kein Projekt</option>{projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}</select></label><label>Status<select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option>Geplant</option><option>Bestätigt</option><option>Erledigt</option></select></label></div><label className="calendar-field"><span><MapPin size={13} />Ort oder Link</span><input value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} maxLength={240} placeholder="Optional" /></label><label className="calendar-field">Notizen<textarea value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} maxLength={3000} placeholder="Details, Vorbereitung oder Kontext …" /></label>{error && <p className="calendar-editor-error"><AlertTriangle size={14} />{error}</p>}</div><footer>{editingId ? <button type="button" className={`calendar-delete${deleteArmed ? " armed" : ""}`} disabled={saving} onClick={deleteEvent}><Trash2 size={15} />{deleteArmed ? "Wirklich löschen?" : "Löschen"}</button> : <span />}<button type="button" onClick={() => setEditorOpen(false)} disabled={saving}>Abbrechen</button><button className="calendar-save" disabled={saving}>{saving ? <LoaderCircle className="spinner-icon" size={15} /> : editingId ? <Pencil size={15} /> : <Plus size={15} />}{saving ? "Speichert …" : editingId ? "Änderungen speichern" : "Termin speichern"}</button></footer></form></div>}
      {notice && <div className="toast"><Check size={16} />{notice}</div>}
    </NexusShell>
  );
}

"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- NEXUS keeps full-document navigation consistent across all workspaces. */

import {
  CalendarCheck2,
  Bell,
  CheckCircle2,
  ChevronRight,
  Command,
  Database,
  FileUp,
  History,
  LayoutDashboard,
  Mic2,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TimerReset,
  Workflow,
} from "lucide-react";
import { useMemo, useState } from "react";
import { NexusShell } from "./NexusShell";

type ChangeType = "Funktion" | "Verbesserung" | "Integration" | "Sicherheit";

const changes: Array<{
  id: string;
  version: string;
  date: string;
  title: string;
  type: ChangeType;
  area: string;
  summary: string;
  details: string[];
  icon: typeof Sparkles;
}> = [
  {
    id: "v19-data-jar-sync",
    version: "V19",
    date: "09. Aug. 2026",
    title: "Bestätigte Data-Jar-Synchronisierung",
    type: "Integration",
    area: "Counter, Siri & Datenqualität",
    summary: "Der Pfand-Kurzbefehl liest den gespeicherten Data-Jar-Stand nach dem Schreiben erneut und NEXUS schützt sich vor widersprüchlichen Ereignissen.",
    details: ["Read-after-write im Kurzbefehl „Pfand dazu“", "Verifizierter Übergangsstand mit 23 Flaschen", "Plausibilitätsprüfung gegen verspätete oder veraltete Pfand-Log-Einträge"],
    icon: RefreshCw,
  },
  {
    id: "v18-data-import",
    version: "V18",
    date: "09. Aug. 2026",
    title: "Geschütztes Datenimport-Center",
    type: "Sicherheit",
    area: "Daten, Backups & Mobile",
    summary: "NEXUS-Backup-Dateien lassen sich prüfen, sicher ablegen oder mit doppelter Rückfallebene übernehmen.",
    details: ["Kompatibilitäts- und Inhaltsvorschau vor jeder Änderung", "Importdatei plus automatisches Sicherheitsbackup des aktuellen Stands", "Dauerhaftes Importprotokoll und mobile Bestätigungsansicht"],
    icon: FileUp,
  },
  {
    id: "v17-calendar",
    version: "V17",
    date: "09. Aug. 2026",
    title: "NEXUS Kalender & exakte Termine",
    type: "Funktion",
    area: "Kalender, Heute & Mobile",
    summary: "Feste Termine und Zeitblöcke erhalten eine eigene plattformübergreifende Kalenderzentrale.",
    details: ["Dauerhafte Termine mit Datum, Uhrzeit, Typ und Projektbezug", "Monatskalender, Agenda und mobile Termin-Erfassung", "ICS-Export für Apple, Windows, Android und Linux"],
    icon: CalendarCheck2,
  },
  {
    id: "v16-safe-restore",
    version: "V16",
    date: "09. Aug. 2026",
    title: "Geschützte Backup-Wiederherstellung",
    type: "Sicherheit",
    area: "Backups & Datenkern",
    summary: "Gespeicherte NEXUS-Stände lassen sich mit Vorschau, Sicherheitskopie und eindeutiger Bestätigung zurückholen.",
    details: ["Vergleich von aktuellem und gewähltem Stand", "Automatisches Backup unmittelbar vor jeder Rücksicherung", "Wiederherstellungsprotokoll und mobile Bestätigungsansicht"],
    icon: ShieldCheck,
  },
  {
    id: "v15-automations",
    version: "V15",
    date: "09. Aug. 2026",
    title: "Automations-Zentrale",
    type: "Funktion",
    area: "Systeme, Siri & Integrationen",
    summary: "Regeln, Verbindungen und Ereignisse erhalten einen eigenen dauerhaft gespeicherten Arbeitsbereich.",
    details: ["Aktivieren und Pausieren gespeicherter Regeln", "Sichere Testläufe ohne externe Änderungen", "Vollständig mobile Bedienung und Ereignisprotokoll"],
    icon: Workflow,
  },
  {
    id: "v14-notifications",
    version: "V14",
    date: "09. Aug. 2026",
    title: "Mitteilungszentrale",
    type: "Funktion",
    area: "Aufgaben, Review & System",
    summary: "NEXUS bündelt relevante Hinweise und lässt Browser-Mitteilungen bewusst pro Gerät aktivieren.",
    details: ["Hinweise aus Aufgaben, Review und Counter", "Lesestatus und Regeln pro Gerät", "Optionale Browser-Mitteilungen mit Testfunktion"],
    icon: Bell,
  },
  {
    id: "v13-today-changelog",
    version: "V13",
    date: "09. Aug. 2026",
    title: "Heute & Woche plus Changelog",
    type: "Funktion",
    area: "Planung & System",
    summary: "Eine ruhige Tageszentrale und ein nachvollziehbarer Verlauf aller wichtigen NEXUS-Arbeiten.",
    details: ["Drei klare Fokus-Aufgaben", "Sieben-Tage-Überblick ohne erfundene Termine", "Eigener Changelog als Unterpunkt von Systeme"],
    icon: CalendarCheck2,
  },
  {
    id: "v12-command-center",
    version: "V12",
    date: "09. Aug. 2026",
    title: "Globale Suche & Command Center",
    type: "Funktion",
    area: "Gesamtes System",
    summary: "Projekte, Aufgaben, Wissen, Seiten und Schnellaktionen sind von überall erreichbar.",
    details: ["Öffnen mit ⌘ K oder Strg K", "Tastatursteuerung mit Pfeilen und Enter", "Direkte Erfassung von Aufgaben, Notizen und Projekten"],
    icon: Search,
  },
  {
    id: "v11-mobile",
    version: "V11",
    date: "09. Aug. 2026",
    title: "Mobile NEXUS-Zentrale",
    type: "Verbesserung",
    area: "iPhone 16 Pro",
    summary: "Dashboard, Navigation und Erfassung wurden für die tägliche mobile Nutzung optimiert.",
    details: ["Mobile Schnellübersicht", "Feste untere Navigation", "PWA- und Homescreen-Vorbereitung"],
    icon: Smartphone,
  },
  {
    id: "project-workspaces",
    version: "V3 Basis",
    date: "09. Aug. 2026",
    title: "Professionelle Projekt-Arbeitsräume",
    type: "Funktion",
    area: "Projekte",
    summary: "Projekte lassen sich öffnen und besitzen Übersicht, Aufgaben, Notizen und Einstellungen.",
    details: ["Eigene Projektdetailseiten", "Nächste Aktion und Fortschritt", "Projektbezogene Notizen und Aufgaben"],
    icon: LayoutDashboard,
  },
  {
    id: "weekly-review",
    version: "V3 Basis",
    date: "09. Aug. 2026",
    title: "Review als Entscheidungszentrale",
    type: "Verbesserung",
    area: "Review",
    summary: "Der Review führt jetzt von offenen Punkten zu konkreten Wochenentscheidungen.",
    details: ["Live-Checkliste", "Drei Wochenergebnisse", "Engpass, nächster Schritt und Verlauf"],
    icon: TimerReset,
  },
  {
    id: "backup-center",
    version: "V3 Basis",
    date: "09. Aug. 2026",
    title: "Backup Center",
    type: "Sicherheit",
    area: "System",
    summary: "Vollständige NEXUS-Stände können erstellt, geprüft und als JSON-Datei gesichert werden.",
    details: ["Projekt-, Aufgaben- und Wissensdaten", "Counter und Ereignisverlauf", "Geschützte Wiederherstellung"],
    icon: ShieldCheck,
  },
  {
    id: "pfand-sync",
    version: "V3 Basis",
    date: "09. Aug. 2026",
    title: "Pfand, Data Jar & Siri verbunden",
    type: "Integration",
    area: "Counter",
    summary: "Data Jar bleibt führend; der Sprachbefehl „Pfand dazu“ überträgt Ereignisse in NEXUS.",
    details: ["Pfandwert automatisch berechnet", "Ereignisverlauf in NEXUS", "Bestehender Siri-Sprachbefehl bleibt erhalten"],
    icon: Mic2,
  },
];

const filters: Array<"Alle" | ChangeType> = ["Alle", "Funktion", "Verbesserung", "Integration", "Sicherheit"];

export function ChangelogCenter() {
  const [filter, setFilter] = useState<(typeof filters)[number]>("Alle");
  const visibleChanges = useMemo(() => filter === "Alle" ? changes : changes.filter((change) => change.type === filter), [filter]);

  return (
    <NexusShell active="changelog">
      <div className="module-page changelog-page">
        <div className="module-breadcrumb"><a href="/">NEXUS</a><ChevronRight size={12} /><a href="/systems">Systeme</a><ChevronRight size={12} /><span>Changelog</span></div>
        <header className="module-hero">
          <div className="module-title-group"><span className="module-page-icon"><History size={24} /></span><div><p className="eyebrow">ACTIVITY LOG</p><h1>Changelog</h1><p>Was in NEXUS gebaut, verbessert oder verbunden wurde — kompakt und dauerhaft nachvollziehbar.</p></div></div>
        </header>

        <nav className="system-submenu" aria-label="System-Untermenü"><a href="/systems"><Database size={15} />Systemübersicht</a><a href="/notifications"><Bell size={15} />Mitteilungen</a><a href="/automations"><Workflow size={15} />Automationen</a><a href="/import"><FileUp size={15} />Datenimport</a><a className="active" href="/changelog" aria-current="page"><History size={15} />Changelog</a></nav>

        <section className="module-stat-strip">
          <article className="stat-accent"><span><Command size={17} /></span><div><small>Aktueller Stand</small><strong>V19</strong><p>Privat veröffentlicht</p></div></article>
          <article><span><Sparkles size={17} /></span><div><small>Dokumentiert</small><strong>{changes.length}</strong><p>Wichtige Ausbauschritte</p></div></article>
          <article><span><CheckCircle2 size={17} /></span><div><small>Heute</small><strong>{changes.length}</strong><p>Aufbauphase des Systems</p></div></article>
          <article className="stat-green"><span><ShieldCheck size={17} /></span><div><small>Status</small><strong>Stabil</strong><p>Alle Kernseiten verfügbar</p></div></article>
        </section>

        <div className="changelog-toolbar" aria-label="Changelog filtern">{filters.map((option) => <button className={filter === option ? "active" : ""} onClick={() => setFilter(option)} key={option}>{option}</button>)}</div>

        <section className="changelog-layout">
          <div className="changelog-timeline">
            {visibleChanges.map((change) => <article className="change-entry" key={change.id}>
              <div className="change-marker"><span><change.icon size={18} /></span><i /></div>
              <div className="change-card">
                <header><div><span>{change.version}</span><em className={`change-${change.type.toLowerCase()}`}>{change.type}</em></div><time>{change.date}</time></header>
                <p className="change-area">{change.area}</p><h2>{change.title}</h2><p>{change.summary}</p>
                <ul>{change.details.map((detail) => <li key={detail}><CheckCircle2 size={13} />{detail}</li>)}</ul>
              </div>
            </article>)}
          </div>

          <aside className="changelog-next">
            <p className="eyebrow">ALS NÄCHSTES</p><h3>NEXUS wächst kontrolliert</h3><p>Jede größere Änderung wird ab jetzt hier dokumentiert und einem Bereich zugeordnet.</p>
            <div><span>01</span><p><strong>Sichere Webhooks</strong><small>Private Schlüssel und externe Trigger</small></p></div>
            <div><span>02</span><p><strong>Externer Kalenderzugang</strong><small>Automatischer Abgleich nach sicherer Freigabe</small></p></div>
            <div><span>03</span><p><strong>Wiederkehrende Termine</strong><small>Serien, Erinnerungen und intelligente Planung</small></p></div>
          </aside>
        </section>
      </div>
    </NexusShell>
  );
}

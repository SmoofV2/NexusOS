"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Full document navigation remains the reliable NEXUS workspace pattern. */

import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Database,
  FileUp,
  History,
  Info,
  LoaderCircle,
  Mic2,
  Play,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Webhook,
  Workflow,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { NexusShell } from "./NexusShell";

type AutomationRule = {
  id: string;
  name: string;
  triggerKey: string;
  triggerLabel: string;
  actionKey: string;
  actionLabel: string;
  source: string;
  mode: string;
  description: string;
  enabled: boolean;
  runCount: number;
  lastRunAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type AutomationEvent = {
  id: string;
  ruleId: string | null;
  status: "Erfolgreich" | "Fehlgeschlagen" | "Hinweis";
  title: string;
  detail: string;
  source: string;
  occurredAt: string;
};

type AutomationPayload = {
  rules?: AutomationRule[];
  events?: AutomationEvent[];
  error?: string;
};

type EventFilter = "Alle" | AutomationEvent["status"];
const filters: EventFilter[] = ["Alle", "Erfolgreich", "Hinweis", "Fehlgeschlagen"];

function eventTime(value: string | null) {
  if (!value) return "Noch nie";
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

function EventIcon({ status }: { status: AutomationEvent["status"] }) {
  if (status === "Erfolgreich") return <CheckCircle2 size={16} />;
  if (status === "Fehlgeschlagen") return <AlertTriangle size={16} />;
  return <Info size={16} />;
}

export function AutomationCenter() {
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [events, setEvents] = useState<AutomationEvent[]>([]);
  const [filter, setFilter] = useState<EventFilter>("Alle");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAutomations = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/automations", { cache: "no-store" });
      const payload = await response.json() as AutomationPayload;
      if (!response.ok) throw new Error(payload.error || "Automationen konnten nicht geladen werden.");
      setRules(payload.rules ?? []);
      setEvents(payload.events ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Automationen konnten nicht geladen werden.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadAutomations(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAutomations]);

  const visibleEvents = useMemo(
    () => filter === "Alle" ? events : events.filter((event) => event.status === filter),
    [events, filter],
  );
  const activeRules = rules.filter((rule) => rule.enabled).length;
  const connectedRules = rules.filter((rule) => rule.mode === "Verbunden").length;
  const testRuns = rules.reduce((total, rule) => total + rule.runCount, 0);

  async function toggleRule(rule: AutomationRule) {
    setBusyId(rule.id);
    setError("");
    try {
      const response = await fetch("/api/automations", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: rule.id, enabled: !rule.enabled }),
      });
      const payload = await response.json() as AutomationPayload & { rule?: AutomationRule };
      if (!response.ok || !payload.rule) throw new Error(payload.error || "Regel konnte nicht geändert werden.");
      setRules((current) => current.map((item) => item.id === rule.id ? payload.rule! : item));
      setEvents(payload.events ?? events);
      setNotice(payload.rule.enabled ? "Regel aktiviert" : "Regel pausiert");
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Regel konnte nicht geändert werden.");
    } finally {
      setBusyId("");
    }
  }

  async function testRule(rule: AutomationRule) {
    setBusyId(rule.id);
    setError("");
    try {
      const response = await fetch("/api/automations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ operation: "test", id: rule.id }),
      });
      const payload = await response.json() as AutomationPayload & { rule?: AutomationRule };
      if (!response.ok || !payload.rule) throw new Error(payload.error || "Testlauf konnte nicht gestartet werden.");
      setRules((current) => current.map((item) => item.id === rule.id ? payload.rule! : item));
      setEvents(payload.events ?? events);
      setNotice("Sicherer Testlauf erfolgreich");
    } catch (testError) {
      setError(testError instanceof Error ? testError.message : "Testlauf konnte nicht gestartet werden.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <NexusShell active="automations">
      <div className="module-page automation-page">
        <div className="module-breadcrumb"><a href="/">NEXUS</a><ChevronRight size={12} /><a href="/systems">Systeme</a><ChevronRight size={12} /><span>Automationen</span></div>
        <header className="module-hero">
          <div className="module-title-group"><span className="module-page-icon"><Workflow size={24} /></span><div><p className="eyebrow">AUTOMATION CENTER</p><h1>Automationen</h1><p>Ein klarer Ort für Auslöser, Aktionen und Ereignisse — sicher testbar und auf allen Geräten nachvollziehbar.</p></div></div>
          <button className="module-secondary-action" type="button" onClick={() => { setLoading(true); loadAutomations(); }} disabled={loading}><RefreshCw size={15} />Aktualisieren</button>
        </header>

        <nav className="system-submenu" aria-label="System-Untermenü"><a href="/systems"><Database size={15} />Systemübersicht</a><a href="/notifications"><Bell size={15} />Mitteilungen</a><a className="active" href="/automations" aria-current="page"><Workflow size={15} />Automationen</a><a href="/import"><FileUp size={15} />Datenimport</a><a href="/changelog"><History size={15} />Changelog</a></nav>

        <section className="module-stat-strip">
          <article className="stat-accent"><span><Zap size={17} /></span><div><small>Aktive Regeln</small><strong>{loading ? "–" : activeRules}</strong><p>von {rules.length || "–"} Regeln</p></div></article>
          <article className="stat-green"><span><CheckCircle2 size={17} /></span><div><small>Verbunden</small><strong>{loading ? "–" : connectedRules}</strong><p>echter Eingang</p></div></article>
          <article><span><Play size={17} /></span><div><small>Testläufe</small><strong>{loading ? "–" : testRuns}</strong><p>ohne Nebenwirkung</p></div></article>
          <article><span><Webhook size={17} /></span><div><small>Webhooks</small><strong>Gesperrt</strong><p>bis sicherer Schlüssel aktiv ist</p></div></article>
        </section>

        <section className="automation-layout">
          <div className="automation-main">
            <article className="automation-rules-card">
              <div className="module-card-title"><div><p className="eyebrow">REGELN</p><h2>Wenn dies passiert → dann das</h2></div><ShieldCheck size={17} /></div>
              {loading && <div className="module-empty large"><LoaderCircle className="spin" size={25} /><strong>Regeln werden geladen</strong><p>Die gespeicherten NEXUS-Abläufe werden vorbereitet.</p></div>}
              {!loading && error && rules.length === 0 && <div className="module-empty large"><AlertTriangle size={25} /><strong>Automationen nicht verfügbar</strong><p>{error}</p></div>}
              {!loading && rules.map((rule) => <article className={`automation-rule${rule.enabled ? " enabled" : ""}`} key={rule.id}>
                <header><span className="automation-rule-icon">{rule.id === "automation-pfand-sync" ? <Mic2 size={18} /> : rule.actionKey === "notification" ? <Bell size={18} /> : rule.actionKey === "backup-reminder" ? <Database size={18} /> : <Zap size={18} />}</span><div><p><i className={rule.mode === "Verbunden" ? "connected" : "prepared"}>{rule.mode}</i><small>{rule.source}</small></p><h3>{rule.name}</h3></div><button type="button" className={`automation-switch${rule.enabled ? " active" : ""}`} aria-label={`${rule.name} ${rule.enabled ? "pausieren" : "aktivieren"}`} aria-pressed={rule.enabled} disabled={busyId === rule.id} onClick={() => toggleRule(rule)}><i /></button></header>
                <p className="automation-description">{rule.description}</p>
                <div className="automation-flow"><span><small>WENN</small><strong>{rule.triggerLabel}</strong></span><ArrowRight size={17} /><span><small>DANN</small><strong>{rule.actionLabel}</strong></span></div>
                <footer><span><Clock3 size={12} />{rule.runCount} Testläufe · {eventTime(rule.lastRunAt)}</span><button type="button" disabled={busyId === rule.id} onClick={() => testRule(rule)}>{busyId === rule.id ? <LoaderCircle className="spin" size={14} /> : <Play size={14} />}Testlauf</button></footer>
              </article>)}
            </article>

            <article className="automation-events-card">
              <div className="module-card-title"><div><p className="eyebrow">EREIGNISPROTOKOLL</p><h2>Was wirklich passiert ist</h2></div><History size={17} /></div>
              <div className="automation-event-filters" aria-label="Ereignisse filtern">{filters.map((option) => <button type="button" className={filter === option ? "active" : ""} onClick={() => setFilter(option)} key={option}>{option}</button>)}</div>
              {!loading && visibleEvents.length === 0 && <div className="module-empty"><History size={23} /><strong>Noch keine passenden Ereignisse</strong><p>Ein sicherer Testlauf erscheint direkt hier.</p></div>}
              {visibleEvents.map((event) => <div className={`automation-event event-${event.status.toLowerCase()}`} key={event.id}><span><EventIcon status={event.status} /></span><div><small>{event.status} · {event.source}</small><strong>{event.title}</strong><p>{event.detail}</p></div><time>{eventTime(event.occurredAt)}</time></div>)}
            </article>
          </div>

          <aside className="automation-side">
            <article className="automation-connection-card"><p className="eyebrow">VERBINDUNGEN</p><h3>Eingänge und Ausgänge</h3><div><span><Smartphone size={16} /></span><p><strong>Apple Kurzbefehle</strong><small>„Pfand dazu“ liest den gespeicherten Stand zurück</small></p><i>Aktiv</i></div><div><span><Database size={16} /></span><p><strong>Data Jar & Notion</strong><small>Bestätigter Gesamtstand über Pfand Log</small></p><i>Verbunden</i></div><div><span><Bell size={16} /></span><p><strong>Browser-Mitteilungen</strong><small>Pro Gerät einstellbar</small></p><i>Bereit</i></div><div><span><Webhook size={16} /></span><p><strong>Externe Webhooks</strong><small>Warten auf Authentifizierung</small></p><i className="muted">Gesperrt</i></div></article>
            <article className="automation-safety-card"><ShieldCheck size={20} /><p className="eyebrow">SICHERER TESTMODUS</p><h3>Keine versteckten Änderungen</h3><p>Ein Testlauf prüft und protokolliert die Regel. Er verändert weder den Pfandstand noch Aufgaben, Notion oder Data Jar.</p></article>
            <a className="automation-notification-link" href="/notifications"><Bell size={17} /><span><strong>Mitteilungsregeln</strong><small>Hinweise pro Gerät festlegen</small></span><ChevronRight size={15} /></a>
          </aside>
        </section>

        {error && rules.length > 0 && <p className="module-hint module-error"><AlertTriangle size={14} />{error}</p>}
        <p className="module-hint"><ShieldCheck size={14} />Regeln und Ereignisse werden dauerhaft gespeichert. Externe Webhooks bleiben blockiert, bis ein privater Schlüssel eingerichtet ist.</p>
        {notice && <div className="toast"><Check size={16} />{notice}</div>}
      </div>
    </NexusShell>
  );
}

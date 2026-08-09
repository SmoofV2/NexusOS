"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- NEXUS uses full document navigation between its multi-page workspaces. */

import {
  Archive,
  Check,
  ChevronRight,
  Database,
  Download,
  FileArchive,
  FileText,
  FolderKanban,
  Gauge,
  HardDrive,
  History,
  Info,
  ListTodo,
  LockKeyhole,
  Plus,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { NexusShell } from "./NexusShell";

type BackupSummary = {
  id: string;
  name: string;
  kind: string;
  projectCount: number;
  taskCount: number;
  knowledgeCount: number;
  noteCount: number;
  counterCount: number;
  createdAt: string;
};

type BackupDetail = BackupSummary & { snapshot: Record<string, unknown> };

function displayTime(value: string) {
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function BackupCenter() {
  const [backups, setBackups] = useState<BackupSummary[]>([]);
  const [selected, setSelected] = useState<BackupDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function selectBackup(id: string) {
    setLoadingDetail(true);
    setError("");
    try {
      const response = await fetch(`/api/backups?id=${encodeURIComponent(id)}`);
      const data = await response.json() as { backup?: BackupDetail; error?: string };
      if (!response.ok || !data.backup) throw new Error(data.error || "Backup nicht verfügbar");
      setSelected(data.backup);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Backup nicht verfügbar");
    } finally {
      setLoadingDetail(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/backups");
        const data = await response.json() as { backups?: BackupSummary[]; error?: string };
        if (!response.ok || !data.backups) throw new Error(data.error || "Backups nicht verfügbar");
        if (!cancelled) {
          setBackups(data.backups);
          if (data.backups[0]) void selectBackup(data.backups[0].id);
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : "Backups nicht verfügbar");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const latest = backups[0];
  const totalEntries = useMemo(() => selected
    ? selected.projectCount + selected.taskCount + selected.knowledgeCount + selected.noteCount + selected.counterCount
    : 0, [selected]);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2800);
  }

  async function createBackup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || creating) return;
    setCreating(true);
    setError("");
    try {
      const response = await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await response.json() as { backup?: BackupDetail; error?: string };
      if (!response.ok || !data.backup) throw new Error(data.error || "Backup konnte nicht erstellt werden");
      const { snapshot: _snapshot, ...summary } = data.backup;
      void _snapshot;
      setBackups((current) => [summary, ...current]);
      setSelected(data.backup);
      setName("");
      showNotice("Vollständiges NEXUS-Backup wurde erstellt.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Backup konnte nicht erstellt werden");
    } finally {
      setCreating(false);
    }
  }

  function downloadBackup() {
    if (!selected) return;
    const blob = new Blob([JSON.stringify(selected.snapshot, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const cleanName = selected.name.toLowerCase().replace(/[^a-z0-9äöüß]+/gi, "-").replace(/^-|-$/g, "");
    link.href = url;
    link.download = `nexus-backup-${cleanName || selected.id}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showNotice("Backup-Datei wurde vorbereitet.");
  }

  return (
    <NexusShell active="backups">
      <div className="backup-page">
        <div className="backup-breadcrumb"><a href="/">NEXUS</a><ChevronRight size={12} /><span>Backups</span></div>
        <header className="backup-hero">
          <div className="backup-title"><span><Archive size={25} /></span><div><p className="eyebrow">BACKUP CENTER</p><h1>Backups</h1><p>Vollständige Momentaufnahmen deiner NEXUS-Daten erstellen, prüfen und als Datei sichern.</p></div></div>
          <form onSubmit={createBackup}><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name des neuen Backups" maxLength={120} aria-label="Backup-Name" required /><button className="primary-button" disabled={creating}><Plus size={16} />{creating ? "Wird erstellt …" : "Backup erstellen"}</button></form>
        </header>

        <section className="backup-stats">
          <article><span><ShieldCheck size={18} /></span><div><small>Status</small><strong>Gesichert</strong><p>Vollständige Datenkopien</p></div></article>
          <article><span><History size={18} /></span><div><small>Stände</small><strong>{backups.length}</strong><p>Im Backup-Verlauf</p></div></article>
          <article><span><HardDrive size={18} /></span><div><small>Letztes Backup</small><strong>{latest ? displayTime(latest.createdAt).split(",")[0] : "–"}</strong><p>{latest?.kind ?? "Noch nicht erstellt"}</p></div></article>
          <article><span><Database size={18} /></span><div><small>Enthalten</small><strong>{totalEntries}</strong><p>Datensätze im gewählten Stand</p></div></article>
        </section>

        {error && <div className="backup-message error">{error}</div>}

        <div className="backup-workspace">
          <section className="backup-history-panel">
            <header><div><p className="eyebrow">VERLAUF</p><h2>Gespeicherte Stände</h2></div><span>{backups.length} Backups</span></header>
            {loading && <div className="backup-empty"><RotateCcw className="spinner-icon" size={24} /><strong>Backups werden geladen</strong></div>}
            {!loading && backups.length === 0 && <div className="backup-empty"><FileArchive size={25} /><strong>Noch kein Backup</strong><p>Erstelle rechts oben deine erste Sicherung.</p></div>}
            <div className="backup-list">
              {backups.map((backup) => (
                <button key={backup.id} className={selected?.id === backup.id ? "active" : ""} onClick={() => void selectBackup(backup.id)}>
                  <span className="backup-list-icon"><FileArchive size={17} /></span>
                  <span><strong>{backup.name}</strong><small>{displayTime(backup.createdAt)}</small></span>
                  <i>{backup.kind}</i><ChevronRight size={14} />
                </button>
              ))}
            </div>
          </section>

          <aside className="backup-detail-panel">
            {loadingDetail && <div className="backup-empty"><RotateCcw className="spinner-icon" size={24} /><strong>Stand wird geöffnet</strong></div>}
            {!loadingDetail && selected && (
              <>
                <header><div><p className="eyebrow">BACKUP-INHALT</p><h2>{selected.name}</h2></div><span>{selected.kind}</span></header>
                <p className="backup-detail-time"><History size={14} />{displayTime(selected.createdAt)}</p>
                <div className="backup-content-grid">
                  <div><FolderKanban size={16} /><span><strong>{selected.projectCount}</strong><small>Projekte</small></span></div>
                  <div><ListTodo size={16} /><span><strong>{selected.taskCount}</strong><small>Aufgaben</small></span></div>
                  <div><Database size={16} /><span><strong>{selected.knowledgeCount}</strong><small>Wissen</small></span></div>
                  <div><FileText size={16} /><span><strong>{selected.noteCount}</strong><small>Notizen</small></span></div>
                  <div><Gauge size={16} /><span><strong>{selected.counterCount}</strong><small>Counter</small></span></div>
                </div>
                <div className="backup-integrity"><ShieldCheck size={18} /><p><strong>Vollständige Momentaufnahme</strong><span>Projekte, Aufgaben, Wissen, Projektnotizen sowie Counter und Ereignisverlauf sind enthalten.</span></p></div>
                <button className="backup-download" onClick={downloadBackup}><Download size={16} />Als JSON-Datei herunterladen</button>
                <div className="backup-restore-note"><LockKeyhole size={17} /><p><strong>Wiederherstellung geschützt</strong><span>Eine automatische Rücksicherung ist absichtlich noch nicht aktiv, damit keine aktuellen Daten versehentlich überschrieben werden.</span></p></div>
              </>
            )}
            {!loadingDetail && !selected && <div className="backup-empty"><Info size={24} /><strong>Backup auswählen</strong><p>Öffne links einen gespeicherten Stand.</p></div>}
          </aside>
        </div>
      </div>
      {notice && <div className="toast"><Check size={16} />{notice}</div>}
    </NexusShell>
  );
}

"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- NEXUS keeps reliable full-document navigation between workspaces. */

import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  Database,
  FileJson,
  FileUp,
  History,
  Info,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
  ShieldCheck,
  UploadCloud,
  Workflow,
} from "lucide-react";
import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import { NexusShell } from "./NexusShell";

type RestoreSection = {
  key: string;
  label: string;
  currentCount: number;
  backupCount: number | null;
  action: "Ersetzen" | "Beibehalten";
};

type ImportPreview = {
  backupId: string;
  format: string;
  compatible: boolean;
  sections: RestoreSection[];
  warnings: string[];
};

type DataImport = {
  id: string;
  filename: string;
  format: string;
  mode: string;
  backupId: string;
  restoreId: string | null;
  status: string;
  message: string;
  createdAt: string;
  completedAt: string | null;
};

const MAX_FILE_SIZE = 2_000_000;

function displayTime(value: string) {
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function DataImportCenter() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [filename, setFilename] = useState("");
  const [fileSize, setFileSize] = useState(0);
  const [snapshot, setSnapshot] = useState<Record<string, unknown> | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [imports, setImports] = useState<DataImport[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/import").then(async (response) => {
      const data = await response.json() as { imports?: DataImport[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Importverlauf nicht verfügbar");
      if (!cancelled) setImports(data.imports ?? []);
    }).catch((requestError) => {
      if (!cancelled) setError(requestError instanceof Error ? requestError.message : "Importverlauf nicht verfügbar");
    }).finally(() => {
      if (!cancelled) setLoadingHistory(false);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!confirmOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [confirmOpen]);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3200);
  }

  async function inspectFile(file?: File) {
    if (!file) return;
    setError("");
    setPreview(null);
    setSnapshot(null);
    if (!file.name.toLowerCase().endsWith(".json")) {
      setError("Bitte wähle eine JSON-Datei aus dem NEXUS Backup Center.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("Die Datei ist größer als 2 MB und wird aus Sicherheitsgründen nicht direkt importiert.");
      return;
    }
    setChecking(true);
    setFilename(file.name);
    setFileSize(file.size);
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Die Datei enthält kein gültiges NEXUS-Backup.");
      }
      const candidate = parsed as Record<string, unknown>;
      const response = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation: "preview", filename: file.name, snapshot: candidate }),
      });
      const data = await response.json() as { preview?: ImportPreview; error?: string };
      if (!response.ok || !data.preview) throw new Error(data.error || "Importdatei konnte nicht geprüft werden");
      setSnapshot(candidate);
      setPreview(data.preview);
    } catch (requestError) {
      setFilename("");
      setFileSize(0);
      setError(requestError instanceof Error ? requestError.message : "Importdatei konnte nicht geprüft werden");
    } finally {
      setChecking(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    void inspectFile(event.target.files?.[0]);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void inspectFile(event.dataTransfer.files?.[0]);
  }

  async function performImport(operation: "save" | "restore") {
    if (!snapshot || !filename || (operation === "restore" && confirmation !== "IMPORTIEREN")) return;
    if (operation === "save") setSaving(true);
    else setRestoring(true);
    setError("");
    try {
      const response = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation, filename, snapshot, confirmation }),
      });
      const data = await response.json() as { imports?: DataImport[]; error?: string };
      if (!response.ok || !data.imports) throw new Error(data.error || "Datenimport fehlgeschlagen");
      setImports(data.imports);
      if (operation === "restore") {
        setConfirmOpen(false);
        setConfirmation("");
        showNotice("NEXUS wurde sicher importiert. Der vorherige Stand und die Importdatei bleiben als Backups erhalten.");
      } else {
        showNotice("Die geprüfte Datei wurde als NEXUS-Backup gespeichert, ohne aktuelle Daten zu verändern.");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Datenimport fehlgeschlagen");
    } finally {
      setSaving(false);
      setRestoring(false);
    }
  }

  const lastImport = imports[0];

  return (
    <NexusShell active="import">
      <div className="import-page">
        <div className="import-breadcrumb"><a href="/">NEXUS</a><ChevronRight size={12} /><a href="/systems">Systeme</a><ChevronRight size={12} /><span>Datenimport</span></div>
        <header className="import-hero">
          <div className="import-title"><span><FileUp size={25} /></span><div><p className="eyebrow">DATA IMPORT CENTER</p><h1>Datenimport</h1><p>NEXUS-Backups prüfen, als sicheren Stand ablegen oder kontrolliert mit automatischer Sicherheitskopie wiederherstellen.</p></div></div>
          <a className="import-backup-link" href="/backups"><Archive size={16} />Backup Center öffnen</a>
        </header>

        <nav className="system-submenu" aria-label="System-Untermenü"><a href="/systems"><Database size={15} />Systemübersicht</a><a href="/notifications"><Bell size={15} />Mitteilungen</a><a href="/automations"><Workflow size={15} />Automationen</a><a className="active" href="/import" aria-current="page"><FileUp size={15} />Datenimport</a><a href="/changelog"><History size={15} />Changelog</a></nav>

        <section className="import-stats">
          <article className="import-stat-accent"><span><ShieldCheck size={18} /></span><div><small>Verfahren</small><strong>Geschützt</strong><p>Prüfung vor jeder Änderung</p></div></article>
          <article><span><FileJson size={18} /></span><div><small>Formate</small><strong>V1–V3</strong><p>NEXUS Backup JSON</p></div></article>
          <article><span><History size={18} /></span><div><small>Importe</small><strong>{imports.length}</strong><p>Dauerhaft protokolliert</p></div></article>
          <article><span><CheckCircle2 size={18} /></span><div><small>Letzter Status</small><strong>{lastImport?.status ?? "Bereit"}</strong><p>{lastImport?.mode ?? "Noch kein Import"}</p></div></article>
        </section>

        {error && <div className="import-message error"><AlertTriangle size={15} />{error}</div>}

        <div className="import-workspace">
          <section className="import-file-panel">
            <header><div><p className="eyebrow">SCHRITT 1</p><h2>Backup-Datei prüfen</h2></div><span>Max. 2 MB</span></header>
            <div
              className={`import-dropzone ${dragging ? "dragging" : ""} ${preview ? "ready" : ""}`}
              onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <input ref={inputRef} type="file" accept=".json,application/json" onChange={onFileChange} aria-label="NEXUS-Backup auswählen" />
              <span>{checking ? <LoaderCircle className="spinner-icon" size={27} /> : preview ? <CheckCircle2 size={27} /> : <UploadCloud size={27} />}</span>
              <strong>{checking ? "Datei wird sicher geprüft …" : preview ? filename : "JSON-Datei auswählen"}</strong>
              <p>{preview ? `${(fileSize / 1024).toFixed(1)} KB · ${preview.format.replace("nexus-backup-", "").toUpperCase()} · kompatibel` : "Hier ablegen oder antippen. Nur NEXUS-Sicherungen im JSON-Format werden akzeptiert."}</p>
              <button type="button" onClick={() => inputRef.current?.click()} disabled={checking}>{preview ? "Andere Datei wählen" : "Datei auswählen"}</button>
            </div>
            <div className="import-file-safety"><LockKeyhole size={17} /><p><strong>Keine direkte Änderung</strong><span>Die Auswahl wird zuerst lokal gelesen und serverseitig auf Format, Vollständigkeit, Größe und sichere Grenzen geprüft.</span></p></div>
          </section>

          <section className="import-preview-panel">
            <header><div><p className="eyebrow">SCHRITT 2</p><h2>Auswirkung prüfen</h2></div>{preview && <span>{preview.compatible ? "Kompatibel" : "Nicht kompatibel"}</span>}</header>
            {!preview && <div className="import-empty"><Info size={25} /><strong>Noch keine geprüfte Datei</strong><p>Nach der Auswahl erscheint hier der Vergleich. Danach kannst du „Nur als Backup speichern“ oder „Importieren & wiederherstellen“ wählen.</p></div>}
            {preview && <>
              <div className="import-preview-list">{preview.sections.map((section) => <p key={section.key}><span><strong>{section.label}</strong><small>{section.action}</small></span><i>{section.currentCount}</i><ArrowRight size={13} /><b>{section.backupCount ?? section.currentCount}</b></p>)}</div>
              <div className="import-actions">
                <button type="button" className="import-save" disabled={saving || restoring} onClick={() => void performImport("save")}>{saving ? <LoaderCircle className="spinner-icon" size={16} /> : <Archive size={16} />}{saving ? "Wird gespeichert …" : "Nur als Backup speichern"}</button>
                <button type="button" className="import-restore" disabled={!preview.compatible || saving || restoring} onClick={() => { setConfirmation(""); setConfirmOpen(true); }}><RotateCcw size={16} />Importieren & wiederherstellen</button>
              </div>
              <p className="import-choice-note"><ShieldCheck size={14} />„Nur speichern“ verändert nichts. „Importieren“ erstellt zuerst zwei rückholbare Backup-Stände.</p>
            </>}
          </section>
        </div>

        <section className="import-history-panel">
          <header><div><p className="eyebrow">PROTOKOLL</p><h2>Importverlauf</h2></div><span>{imports.length} Vorgänge</span></header>
          {loadingHistory && <div className="import-empty compact"><LoaderCircle className="spinner-icon" size={23} /><strong>Importverlauf wird geladen</strong></div>}
          {!loadingHistory && imports.length === 0 && <div className="import-empty compact"><History size={23} /><strong>Noch keine Importdatei übernommen</strong><p>Erste erfolgreiche oder fehlgeschlagene Vorgänge werden hier dauerhaft dokumentiert.</p></div>}
          <div className="import-history-list">{imports.map((entry) => <article key={entry.id}><span className={entry.status === "Erfolgreich" ? "success" : entry.status === "Fehlgeschlagen" ? "failed" : "pending"}>{entry.status === "Erfolgreich" ? <CheckCircle2 size={17} /> : entry.status === "Fehlgeschlagen" ? <AlertTriangle size={17} /> : <LoaderCircle size={17} />}</span><div><strong>{entry.filename}</strong><small>{entry.message}</small></div><p><b>{entry.mode}</b><span>{displayTime(entry.completedAt ?? entry.createdAt)}</span></p></article>)}</div>
        </section>
      </div>

      {confirmOpen && preview && <div className="import-dialog-layer" role="presentation"><button className="import-dialog-backdrop" aria-label="Import schließen" onClick={() => !restoring && setConfirmOpen(false)} /><section className="import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-confirm-title"><header><span><FileUp size={21} /></span><div><p className="eyebrow">GESCHÜTZTER DATENIMPORT</p><h2 id="import-confirm-title">„{filename}“ übernehmen</h2></div></header><div className="import-safety-steps"><p><i>1</i><span><strong>Importdatei als Backup sichern</strong><small>Der hochgeladene Stand bleibt unverändert abrufbar.</small></span></p><p><i>2</i><span><strong>Aktuelles NEXUS sichern</strong><small>Unmittelbar vor dem Ersetzen entsteht eine zweite Sicherheitskopie.</small></span></p><p><i>3</i><span><strong>{preview.sections.filter((section) => section.action === "Ersetzen").length} Bereiche wiederherstellen</strong><small>Ältere, nicht enthaltene Bereiche bleiben erhalten.</small></span></p></div>{preview.warnings.map((warning) => <p className="import-warning" key={warning}><ShieldCheck size={14} />{warning}</p>)}<label>Zum Bestätigen <strong>IMPORTIEREN</strong> eingeben<input value={confirmation} onChange={(event) => setConfirmation(event.target.value.toUpperCase())} placeholder="IMPORTIEREN" autoComplete="off" /></label>{error && <div className="import-message error"><AlertTriangle size={14} />{error}</div>}<footer><button type="button" onClick={() => setConfirmOpen(false)} disabled={restoring}>Abbrechen</button><button type="button" className="import-confirm" disabled={confirmation !== "IMPORTIEREN" || restoring} onClick={() => void performImport("restore")}>{restoring ? <LoaderCircle className="spinner-icon" size={16} /> : <RotateCcw size={16} />}{restoring ? "Sicherheitskopien & Import …" : "Sicher importieren"}</button></footer></section></div>}
      {notice && <div className="toast"><Check size={16} />{notice}</div>}
    </NexusShell>
  );
}

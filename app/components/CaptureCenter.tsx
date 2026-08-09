"use client";

import {
  BookOpen,
  Check,
  FolderKanban,
  ListTodo,
  LoaderCircle,
  Sparkles,
  X,
} from "lucide-react";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";

export type CaptureType = "task" | "knowledge" | "project";

export const NEXUS_CAPTURE_EVENT = "nexus:capture";

export function openNexusCapture(type: CaptureType = "task") {
  window.dispatchEvent(new CustomEvent<CaptureType>(NEXUS_CAPTURE_EVENT, { detail: type }));
}

type ProjectOption = { id: string; name: string };

const captureOptions: Array<{ type: CaptureType; label: string; icon: typeof ListTodo }> = [
  { type: "task", label: "Aufgabe", icon: ListTodo },
  { type: "knowledge", label: "Wissen", icon: BookOpen },
  { type: "project", label: "Projekt", icon: FolderKanban },
];

export function CaptureCenter({
  open,
  onClose,
  initialType = "task",
}: {
  open: boolean;
  onClose: () => void;
  initialType?: CaptureType;
}) {
  const [type, setType] = useState<CaptureType>(initialType);
  const [title, setTitle] = useState("");
  const [area, setArea] = useState("Allgemein");
  const [detail, setDetail] = useState("");
  const [projectId, setProjectId] = useState("");
  const [priority, setPriority] = useState("Mittel");
  const [groupLabel, setGroupLabel] = useState("Heute");
  const [knowledgeType, setKnowledgeType] = useState("Notiz");
  const [projectStatus, setProjectStatus] = useState("Planung");
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    fetch("/api/projects")
      .then(async (response) => {
        const data = await response.json() as { projects?: ProjectOption[] };
        if (response.ok && data.projects) setProjects(data.projects);
      })
      .catch(() => undefined);
  }, [initialType, open]);

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose, open]);

  if (!open) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    setError("");

    const request = type === "task"
      ? {
          endpoint: "/api/tasks",
          destination: "/tasks",
          body: {
            title,
            projectId: projectId || null,
            priority,
            groupLabel,
            dueLabel: groupLabel,
          },
        }
      : type === "knowledge"
        ? {
            endpoint: "/api/knowledge",
            destination: "/knowledge",
            body: { title, type: knowledgeType, area, content: detail },
          }
        : {
            endpoint: "/api/projects",
            destination: "/projects",
            body: {
              name: title,
              area,
              status: projectStatus,
              progress: 0,
              nextStep: detail || "Nächsten Schritt festlegen",
              dueLabel: "Ohne Termin",
              tone: "violet",
            },
          };

    try {
      const response = await fetch(request.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request.body),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Eintrag konnte nicht gespeichert werden.");
      window.location.assign(request.destination);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Eintrag konnte nicht gespeichert werden.");
      setBusy(false);
    }
  }

  return (
    <div className="modal-shell" role="dialog" aria-modal="true" aria-label="Schnell erfassen">
      <button className="modal-backdrop" onClick={onClose} aria-label="Dialog schließen" />
      <form className="capture-modal capture-form" onSubmit={submit}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Schließen"><X size={18} /></button>
        <span className="modal-icon"><Sparkles size={21} /></span>
        <p className="eyebrow">CAPTURE CENTER</p>
        <h2>Direkt richtig erfassen</h2>
        <p>Wähle den Typ. NEXUS speichert den Eintrag dauerhaft im passenden Bereich.</p>

        <div className="capture-type-switch" aria-label="Eintragstyp wählen">
          {captureOptions.map((option) => (
            <button
              type="button"
              key={option.type}
              className={type === option.type ? "active" : ""}
              onClick={() => { setType(option.type); setError(""); }}
            >
              <option.icon size={15} />{option.label}
            </button>
          ))}
        </div>

        <label className="capture-field">
          <span>{type === "project" ? "Projektname" : "Titel"}</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required placeholder={type === "task" ? "Was ist der nächste Schritt?" : type === "project" ? "Wie heißt das Vorhaben?" : "Was möchtest du festhalten?"} />
        </label>

        {type === "task" && (
          <div className="capture-field-grid">
            <label className="capture-field"><span>Projekt</span><select value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="">Inbox / ohne Projekt</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
            <label className="capture-field"><span>Priorität</span><select value={priority} onChange={(event) => setPriority(event.target.value)}><option>Hoch</option><option>Mittel</option><option>Niedrig</option></select></label>
            <label className="capture-field capture-field-wide"><span>Zeitraum</span><select value={groupLabel} onChange={(event) => setGroupLabel(event.target.value)}><option>Heute</option><option>Diese Woche</option><option>Wartet</option></select></label>
          </div>
        )}

        {type === "knowledge" && (
          <>
            <div className="capture-field-grid">
              <label className="capture-field"><span>Art</span><select value={knowledgeType} onChange={(event) => setKnowledgeType(event.target.value)}><option>Notiz</option><option>Idee</option><option>Entscheidung</option><option>Referenz</option><option>Konzept</option></select></label>
              <label className="capture-field"><span>Bereich</span><input value={area} onChange={(event) => setArea(event.target.value)} maxLength={80} /></label>
            </div>
            <label className="capture-field"><span>Inhalt</span><textarea value={detail} onChange={(event) => setDetail(event.target.value)} maxLength={4000} rows={4} placeholder="Kurze Notiz oder Kontext …" /></label>
          </>
        )}

        {type === "project" && (
          <>
            <div className="capture-field-grid">
              <label className="capture-field"><span>Bereich</span><input value={area} onChange={(event) => setArea(event.target.value)} maxLength={80} /></label>
              <label className="capture-field"><span>Status</span><select value={projectStatus} onChange={(event) => setProjectStatus(event.target.value)}><option>Planung</option><option>Aktiv</option><option>Pausiert</option></select></label>
            </div>
            <label className="capture-field"><span>Nächster Schritt</span><textarea value={detail} onChange={(event) => setDetail(event.target.value)} maxLength={180} rows={3} placeholder="Was passiert als Nächstes?" /></label>
          </>
        )}

        {error && <p className="capture-error">{error}</p>}
        <button className="primary-button capture-submit" disabled={busy || !title.trim()}>
          {busy ? <LoaderCircle className="spinner-icon" size={17} /> : <Check size={17} />}
          {busy ? "Wird gespeichert …" : "Dauerhaft speichern"}
        </button>
      </form>
    </div>
  );
}

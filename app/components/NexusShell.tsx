"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Full document navigation avoids the current multi-route client-navigation lock. */

import {
  Bell,
  BookOpen,
  Boxes,
  Command,
  FolderKanban,
  Gauge,
  Home,
  ListTodo,
  Menu,
  Plus,
  Search,
  Settings,
  Sparkles,
  TimerReset,
  WalletCards,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

export type SectionId =
  | "overview"
  | "projects"
  | "tasks"
  | "counter"
  | "knowledge"
  | "finance"
  | "review"
  | "systems"
  | "settings";

type Theme = "violet" | "blue" | "green";

const themeLabels: Record<Theme, string> = {
  violet: "Violettes Farbschema",
  blue: "Blaues Farbschema",
  green: "Grünes Farbschema",
};

const navigation = [
  { id: "overview", label: "Übersicht", href: "/", icon: Home },
  { id: "projects", label: "Projekte", href: "/projects", icon: FolderKanban },
  { id: "tasks", label: "Aufgaben", href: "/tasks", icon: ListTodo },
  { id: "counter", label: "Counter", href: "/counter", icon: Gauge },
  { id: "knowledge", label: "Wissen", href: "/knowledge", icon: BookOpen },
  { id: "finance", label: "Finanzen", href: "/finance", icon: WalletCards },
  { id: "review", label: "Review", href: "/review", icon: TimerReset },
  { id: "systems", label: "Systeme", href: "/systems", icon: Boxes },
] as const;

export function NexusShell({
  active,
  children,
}: {
  active: SectionId;
  children: ReactNode;
}) {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "violet";
    const saved = window.localStorage.getItem("nexus-theme") as Theme | null;
    return saved && ["violet", "blue", "green"].includes(saved) ? saved : "violet";
  });
  const [mobileMenu, setMobileMenu] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("nexus-theme", theme);
  }, [theme]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  return (
    <main className="nexus-app section-app">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`} aria-label="Hauptnavigation">
        <a className="brand" href="/" aria-label="NEXUS Übersicht">
          <span className="brand-mark"><Command size={20} /></span>
          <span className="brand-copy"><strong>NEXUS</strong><small>OS · V3 alpha</small></span>
        </a>

        <nav className="nav-list">
          {navigation.map((item) => (
            <a
              key={item.id}
              className={active === item.id ? "nav-item active" : "nav-item"}
              href={item.href}
              onClick={() => setMobileMenu(false)}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="server-mini">
            <span className="status-dot" />
            <span><strong>System stabil</strong><small>Alle Dienste verfügbar</small></span>
          </div>
          <a className={active === "settings" ? "nav-item active" : "nav-item"} href="/settings">
            <Settings size={18} /><span>Einstellungen</span>
          </a>
        </div>
      </aside>

      {mobileMenu && <button className="menu-backdrop" aria-label="Menü schließen" onClick={() => setMobileMenu(false)} />}

      <section className="workspace">
        <header className="topbar">
          <button className="mobile-menu-button" onClick={() => setMobileMenu(true)} aria-label="Menü öffnen">
            <Menu size={20} />
          </button>
          <div className="search-box">
            <Search size={17} />
            <input ref={searchRef} aria-label="NEXUS durchsuchen" placeholder="In NEXUS suchen …" />
            <kbd>⌘ K</kbd>
          </div>
          <div className="top-actions">
            <div className="theme-switcher" aria-label="Farbschema wählen">
              {(["violet", "blue", "green"] as Theme[]).map((color) => (
                <button
                  key={color}
                  className={`theme-dot theme-${color} ${theme === color ? "selected" : ""}`}
                  aria-label={themeLabels[color]}
                  onClick={() => setTheme(color)}
                />
              ))}
            </div>
            <button className="icon-button" aria-label="Mitteilungen"><Bell size={18} /><span className="notification-dot" /></button>
            <button className="avatar" aria-label="Profil von Marco">MS</button>
          </div>
        </header>

        {children}

        <nav className="mobile-nav section-mobile-nav" aria-label="Mobile Navigation">
          <a className={active === "overview" ? "active" : ""} href="/"><Home size={19} /><span>Home</span></a>
          <a className={active === "tasks" ? "active" : ""} href="/tasks"><ListTodo size={19} /><span>Aufgaben</span></a>
          <button className="capture-nav" onClick={() => setCaptureOpen(true)}><Plus size={19} /><span>Erfassen</span></button>
          <a className={active === "counter" ? "active" : ""} href="/counter"><Gauge size={19} /><span>Counter</span></a>
          <button onClick={() => setMobileMenu(true)}><Menu size={19} /><span>Mehr</span></button>
        </nav>
      </section>

      {captureOpen && (
        <div className="modal-shell" role="dialog" aria-modal="true" aria-label="Schnell erfassen">
          <button className="modal-backdrop" onClick={() => setCaptureOpen(false)} aria-label="Dialog schließen" />
          <div className="capture-modal quick-link-modal">
            <button className="modal-close" onClick={() => setCaptureOpen(false)} aria-label="Schließen"><X size={18} /></button>
            <span className="modal-icon"><Sparkles size={21} /></span>
            <p className="eyebrow">CAPTURE CENTER</p>
            <h2>Direkt zum richtigen Ort</h2>
            <p>Wähle, was du festhalten möchtest. Der vollständige Schnellerfassungs-Editor folgt in der nächsten Datenphase.</p>
            <div className="capture-link-list">
              <a href="/tasks"><ListTodo size={17} /><span><strong>Neue Aufgabe</strong><small>In den Task Hub wechseln</small></span></a>
              <a href="/knowledge"><BookOpen size={17} /><span><strong>Notiz oder Idee</strong><small>Im Knowledge Hub erfassen</small></span></a>
              <a href="/projects"><FolderKanban size={17} /><span><strong>Projekt</strong><small>Im Work Hub anlegen</small></span></a>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

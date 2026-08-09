"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Full document navigation avoids the current multi-route client-navigation lock. */

import {
  Archive,
  Bell,
  BookOpen,
  Boxes,
  CalendarCheck2,
  CalendarDays,
  Command,
  FileUp,
  FolderKanban,
  Gauge,
  Home,
  History,
  ListTodo,
  Menu,
  Plus,
  Settings,
  TimerReset,
  WalletCards,
  Workflow,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  CaptureCenter,
  type CaptureType,
  NEXUS_CAPTURE_EVENT,
} from "./CaptureCenter";
import { GlobalCommandCenter } from "./GlobalCommandCenter";

export type SectionId =
  | "overview"
  | "today"
  | "calendar"
  | "projects"
  | "tasks"
  | "counter"
  | "knowledge"
  | "finance"
  | "review"
  | "systems"
  | "notifications"
  | "automations"
  | "import"
  | "changelog"
  | "backups"
  | "settings";

type Theme = "violet" | "blue" | "green";

const themeLabels: Record<Theme, string> = {
  violet: "Violettes Farbschema",
  blue: "Blaues Farbschema",
  green: "Grünes Farbschema",
};

const navigation = [
  { id: "overview", label: "Übersicht", href: "/", icon: Home },
  { id: "today", label: "Heute & Woche", href: "/today", icon: CalendarCheck2 },
  { id: "calendar", label: "Kalender", href: "/calendar", icon: CalendarDays },
  { id: "projects", label: "Projekte", href: "/projects", icon: FolderKanban },
  { id: "tasks", label: "Aufgaben", href: "/tasks", icon: ListTodo },
  { id: "counter", label: "Counter", href: "/counter", icon: Gauge },
  { id: "knowledge", label: "Wissen", href: "/knowledge", icon: BookOpen },
  { id: "finance", label: "Finanzen", href: "/finance", icon: WalletCards },
  { id: "review", label: "Review", href: "/review", icon: TimerReset },
  { id: "systems", label: "Systeme", href: "/systems", icon: Boxes },
  { id: "notifications", label: "Mitteilungen", href: "/notifications", icon: Bell, nested: true },
  { id: "automations", label: "Automationen", href: "/automations", icon: Workflow, nested: true },
  { id: "import", label: "Datenimport", href: "/import", icon: FileUp, nested: true },
  { id: "changelog", label: "Changelog", href: "/changelog", icon: History, nested: true },
  { id: "backups", label: "Backups", href: "/backups", icon: Archive },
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
  const [captureType, setCaptureType] = useState<CaptureType>("task");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("nexus-theme", theme);
  }, [theme]);

  useEffect(() => {
    function openCapture(event: Event) {
      const requestedType = (event as CustomEvent<CaptureType>).detail;
      setCaptureType(["task", "knowledge", "project"].includes(requestedType) ? requestedType : "task");
      setCaptureOpen(true);
    }
    window.addEventListener(NEXUS_CAPTURE_EVENT, openCapture);
    return () => window.removeEventListener(NEXUS_CAPTURE_EVENT, openCapture);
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
              className={`${active === item.id ? "nav-item active" : "nav-item"}${"nested" in item && item.nested ? " nav-subitem" : ""}`}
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
          <button className="mobile-menu-button" onClick={() => setMobileMenu(true)} aria-label="Menü öffnen" aria-expanded={mobileMenu}>
            <Menu size={20} />
          </button>
          <GlobalCommandCenter
            onCapture={(type) => { setCaptureType(type); setCaptureOpen(true); }}
          />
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
            <a className="icon-button" href="/notifications" aria-label="Mitteilungen öffnen"><Bell size={18} /><span className="notification-dot" /></a>
            <button className="avatar" aria-label="Profil von Marco">MS</button>
          </div>
        </header>

        {children}

        <nav className="mobile-nav section-mobile-nav" aria-label="Mobile Navigation">
          <a className={active === "overview" ? "active" : ""} href="/" aria-current={active === "overview" ? "page" : undefined}><Home size={19} /><span>Home</span></a>
          <a className={active === "tasks" ? "active" : ""} href="/tasks" aria-current={active === "tasks" ? "page" : undefined}><ListTodo size={19} /><span>Aufgaben</span></a>
          <button className="capture-nav" onClick={() => { setCaptureType("task"); setCaptureOpen(true); }}><Plus size={19} /><span>Erfassen</span></button>
          <a className={active === "counter" ? "active" : ""} href="/counter" aria-current={active === "counter" ? "page" : undefined}><Gauge size={19} /><span>Counter</span></a>
          <button className={!['overview', 'tasks', 'counter'].includes(active) ? "active" : ""} onClick={() => setMobileMenu(true)} aria-expanded={mobileMenu}><Menu size={19} /><span>Mehr</span></button>
        </nav>
      </section>

      <CaptureCenter key={`${captureType}-${captureOpen}`} open={captureOpen} initialType={captureType} onClose={() => setCaptureOpen(false)} />
    </main>
  );
}

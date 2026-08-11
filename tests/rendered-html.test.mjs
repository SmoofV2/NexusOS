import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { register } from "node:module";
import test from "node:test";

// middleware.ts runs on every request and reads AUTH_MODE via
// nexus:runtime-env, which resolves to lib/runtime-env.cloudflare.ts (and
// transitively `cloudflare:workers`) in this build — see
// tests/support/cloudflare-workers-loader.mjs for why this is needed here.
register("./support/cloudflare-workers-loader.mjs", import.meta.url);

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the NEXUS dashboard shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>NEXUS OS — Dein persönliches System<\/title>/i);
  assert.match(html, /Guten Tag/);
  assert.match(html, /Marco\./);
  assert.match(html, /COUNTER CENTER/);
  assert.match(html, /Pfand dazu/);
  assert.match(html, /17/);
  assert.match(html, /Mobile NEXUS Übersicht/);
  assert.match(html, /manifest\.webmanifest/);
  assert.match(html, /apple-touch-icon\.png/);
  assert.match(html, /viewport-fit=cover/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);
});

test("server-renders every NEXUS workspace page", async () => {
  const pages = [
    ["/today", "Heute & Woche | NEXUS OS", "TODAY HUB"],
    ["/calendar", "Kalender | NEXUS OS", "CALENDAR CENTER"],
    ["/projects", "Projekte | NEXUS OS", "WORK HUB"],
    ["/tasks", "Aufgaben | NEXUS OS", "TASK HUB"],
    ["/counter", "Counter | NEXUS OS", "COUNTER CENTER"],
    ["/knowledge", "Wissen | NEXUS OS", "KNOWLEDGE HUB"],
    ["/finance", "Finanzen | NEXUS OS", "FINANCE CENTER"],
    ["/review", "Review | NEXUS OS", "REVIEW HUB"],
    ["/systems", "Systeme | NEXUS OS", "SYSTEMS HUB"],
    ["/notifications", "Mitteilungen | NEXUS OS", "NOTIFICATION CENTER"],
    ["/automations", "Automationen | NEXUS OS", "AUTOMATION CENTER"],
    ["/import", "Datenimport | NEXUS OS", "DATA IMPORT CENTER"],
    ["/changelog", "Changelog | NEXUS OS", "ACTIVITY LOG"],
    ["/backups", "Backups | NEXUS OS", "BACKUP CENTER"],
    ["/settings", "Einstellungen | NEXUS OS", "NEXUS CONTROL"],
  ];

  for (const [path, title, marker] of pages) {
    const response = await render(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.match(html, new RegExp(`<title>${title}<\\/title>`, "i"), path);
    assert.match(html, new RegExp(marker), path);
  }
});

test("workspace navigation uses reliable document links", async () => {
  const response = await render("/projects");
  const html = await response.text();
  for (const href of [
    "/",
    "/today",
    "/calendar",
    "/projects",
    "/tasks",
    "/counter",
    "/knowledge",
    "/finance",
    "/review",
    "/systems",
    "/notifications",
    "/automations",
    "/import",
    "/changelog",
    "/backups",
    "/settings",
  ]) {
    assert.match(html, new RegExp(`<a[^>]+href=["']${href}["']`, "i"), href);
  }
});

test("server-renders a project detail workspace shell", async () => {
  const response = await render("/projects/project-nexus-v3");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>Projekt \| NEXUS OS<\/title>/i);
  assert.match(html, /Projekt wird geöffnet/);
  assert.match(html, /href="\/projects"/);
});

test("mobile navigation marks only the current workspace destination", async () => {
  const response = await render("/tasks");
  const html = await response.text();
  assert.match(html, /<a class="active" href="\/tasks"[^>]*>/i);
  assert.doesNotMatch(html, /<a class="active" href="\/counter"[^>]*>/i);
});

test("review workspace renders the persistent control center shell", async () => {
  const response = await render("/review");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Review-Zentrale wird vorbereitet/);
  assert.match(html, /Erfassen/);
  assert.match(html, /REVIEW HUB/);
});

test("mobile app manifest exposes NEXUS home-screen entry points", async () => {
  const manifestUrl = new URL("../public/manifest.webmanifest", import.meta.url);
  const manifest = JSON.parse(await readFile(manifestUrl, "utf8"));
  assert.equal(manifest.name, "NEXUS OS");
  assert.equal(manifest.display, "standalone");
  assert.deepEqual(manifest.icons.map((icon) => icon.sizes), ["192x192", "512x512"]);
  assert.deepEqual(manifest.shortcuts.map((shortcut) => shortcut.url), ["/tasks", "/counter", "/review", "/automations", "/calendar"]);
});

test("global command center is available across the dashboard and workspaces", async () => {
  for (const path of ["/", "/today", "/calendar", "/projects", "/review", "/notifications", "/automations", "/import", "/changelog", "/settings"]) {
    const response = await render(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.match(html, /NEXUS Suche und Command Center öffnen/i, path);
    assert.match(html, /In NEXUS suchen|NEXUS durchsuchen/i, path);
  }
});

test("changelog documents the latest NEXUS work", async () => {
  const response = await render("/changelog");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Globale Suche &amp; Command Center/i);
  assert.match(html, /Mitteilungszentrale/i);
  assert.match(html, /Automations-Zentrale/i);
  assert.match(html, /Geschützte Backup-Wiederherstellung/i);
  assert.match(html, /NEXUS Kalender &amp; exakte Termine/i);
  assert.match(html, /Geschütztes Datenimport-Center/i);
  assert.match(html, /Bestätigte Data-Jar-Synchronisierung/i);
  assert.match(html, /Heute &amp; Woche plus Changelog/i);
  assert.match(html, /Pfand, Data Jar &amp; Siri verbunden/i);
});

test("calendar center exposes exact dates and portable export", async () => {
  const response = await render("/calendar");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Exakte Termine, Zeitblöcke und Erinnerungen/i);
  assert.match(html, /Monat exportieren/i);
  assert.match(html, /Plattformübergreifend/i);
  assert.match(html, /Kalender wird geladen/i);
});

test("backup center advertises guarded restore protection", async () => {
  const response = await render("/backups");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /automatischer Sicherheitskopie wiederherstellen/i);
  assert.match(html, /Automatische Sicherheitskopie/i);
  assert.match(html, /Backups werden geladen/i);
});

test("data import center exposes guarded preview and mobile-safe choices", async () => {
  const response = await render("/import");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /JSON-Datei auswählen/i);
  assert.match(html, /Nur als Backup speichern/i);
  assert.match(html, /Importieren &amp; wiederherstellen/i);
  assert.match(html, /Importverlauf/i);
  assert.match(html, /Nur NEXUS-Sicherungen/i);
  assert.match(html, /href="\/backups"/i);
});

test("automation center exposes safe persistent rule controls", async () => {
  const response = await render("/automations");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Regeln werden geladen/i);
  assert.match(html, /Ereignisprotokoll/i);
  assert.match(html, /Sicherer Testmodus/i);
  assert.match(html, /Bestätigter Gesamtstand über Pfand Log/i);
  assert.match(html, /href="\/notifications"/i);
  assert.match(html, /href="\/changelog"/i);
  assert.match(html, /href="\/import"/i);
});

test("counter center documents the verified Data Jar readback", async () => {
  const response = await render("/counter");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Data Jar wird zuerst aktualisiert und danach erneut gelesen/i);
  assert.match(html, /bestätigte Gesamtstand/i);
});

test("notification center exposes device-local controls", async () => {
  const response = await render("/notifications");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Was Aufmerksamkeit braucht/i);
  assert.match(html, /Was angezeigt wird/i);
  assert.match(html, /Bevorzugte Uhrzeit/i);
  assert.match(html, /href="\/changelog"/i);
  assert.match(html, /href="\/import"/i);
});

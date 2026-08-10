import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { startPostgresStack } from "./support/postgres-stack.mjs";

// Automates the manual verification done during the self-hosting migration
// against the real nexus-backup-neu.json export (kept local-only, not
// committed — see project decision in the migration history): restoring a
// nexus-backup-v3 snapshot through /api/import must work identically
// against Postgres to how it already works against D1. This uses a small
// synthetic fixture instead of the real personal backup file.

let stack;
let fixture;

before(async () => {
  const fixtureText = await readFile(new URL("./fixtures/synthetic-backup.json", import.meta.url), "utf8");
  fixture = JSON.parse(fixtureText);
  stack = await startPostgresStack({ port: 4176, pgPort: 25433 });
});

after(async () => {
  if (stack?.available) await stack.stop();
});

async function callImport(operation, extra = {}) {
  const response = await fetch(`${stack.baseUrl}/api/import`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ operation, filename: "synthetic-backup.json", snapshot: fixture, ...extra }),
  });
  return { status: response.status, body: await response.json() };
}

test("postgres import: preview reports the fixture as compatible with correct counts", async (t) => {
  if (!stack.available) return t.skip(stack.reason);
  const { status, body } = await callImport("preview");
  assert.equal(status, 200);
  assert.equal(body.preview.format, "nexus-backup-v3");
  assert.equal(body.preview.compatible, true);
  const byKey = Object.fromEntries(body.preview.sections.map((section) => [section.key, section.backupCount]));
  assert.equal(byKey.projects, 1);
  assert.equal(byKey.tasks, 1);
  assert.equal(byKey.knowledgeItems, 1);
  assert.equal(byKey.counterEvents, 1);
});

test("postgres import: restore replaces data and the Pfand balance lands on the fixture's value", async (t) => {
  if (!stack.available) return t.skip(stack.reason);
  const { status, body } = await callImport("restore", { confirmation: "IMPORTIEREN" });
  assert.equal(status, 200);
  assert.equal(body.dataImport.status, "Erfolgreich");
  assert.equal(body.dataImport.counts.projects, 1);
  assert.equal(body.dataImport.counts.tasks, 1);
  assert.equal(body.dataImport.counts.counterEvents, 1);

  const counterResponse = await fetch(`${stack.baseUrl}/api/counters/pfand`);
  const counterData = await counterResponse.json();
  assert.equal(counterData.counter.currentCount, 5);
  assert.equal(counterData.counter.events.length, 1);

  const projectsResponse = await fetch(`${stack.baseUrl}/api/projects`);
  const projectsData = await projectsResponse.json();
  assert.deepEqual(projectsData.projects.map((project) => project.id), ["fixture-project-1"]);
});

test("postgres import: a pre-restore safety backup is created automatically", async (t) => {
  if (!stack.available) return t.skip(stack.reason);
  const response = await fetch(`${stack.baseUrl}/api/backups`);
  const data = await response.json();
  const hasSafetyBackup = data.backups.some((backup) => backup.kind === "Vor Wiederherstellung");
  assert.equal(hasSafetyBackup, true);
});

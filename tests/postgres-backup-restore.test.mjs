import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { after, before, test } from "node:test";
import { startPostgresStack } from "./support/postgres-stack.mjs";

// Verifies SELF_HOSTING.md's documented Postgres restore procedure
// ("Wiederherstellung aus einem Postgres-Backup") end-to-end against a real
// container, replaying the *exact* real-world sequence rather than a clean
// database: startPostgresStack() already runs db/migrations/postgres's
// migrate step before this file touches anything, exactly like the
// `migrate` Docker Compose service always completes before `app` starts
// (and before a human could ever reach the documented restore command) --
// see docker-compose.yml's `depends_on: migrate: condition:
// service_completed_successfully`. So by the time a real restore happens,
// schema-already-exists is the only reachable state, never a blank DB.
//
// This test caught a real data-loss bug the first time it ran: a plain
// `pg_dump` (no --clean) COPYs table data in an order that's only
// guaranteed FK-safe when restoring into an *empty* database (where
// constraints get (re-)added only after all data loads). Restoring that
// same plain dump onto an already-migrated schema -- the only scenario
// that actually occurs here -- hits the schema's already-active foreign
// key constraints mid-COPY, and any child-table COPY that happens to run
// before its parent table's COPY silently fails and drops that table's
// rows, while psql (no -v ON_ERROR_STOP=1) keeps going without a nonzero
// exit code. Confirmed concretely: counter_events, project_notes,
// backup_restores, and data_imports all lost their rows this way in a
// real run, while sibling tables restored fine. Fix: docker-compose.yml's
// `backup` service now sets `POSTGRES_EXTRA_OPTS: --clean --if-exists`,
// so every dump now DROPs (if present) and recreates each object before
// loading its data -- removing the "already has constraints" precondition
// entirely, safe on both an empty DB (DROP IF EXISTS is a no-op) and an
// already-migrated one. This test exercises that fixed dump/restore path
// and would fail again if that flag were ever removed.
//
// Uses the same synthetic-backup.json fixture as postgres-import.test.mjs
// (via POST /api/import) to seed a known, non-trivial, multi-table
// baseline. Reusing that already-tested path also matters for
// correctness: db/backup-store.ts's restoreBackup() does an explicit
// DELETE FROM on every table it imports into before inserting the
// fixture's rows, so seeding this way can't leave stray rows behind from
// the lazy ensureContentStorage()/ensureCounterStorage() demo-data seeding
// that app/api/*/route.ts triggers on first touch (see the big comment on
// the restore test below -- this is *why* no test step between the wipe
// and the restore may call fetch()).
//
// Requires Docker; skips itself (like the other tests/*-postgres.test.mjs
// files) if it's not available.

const PG_USER = "nexus_test";
const PG_PASSWORD = "nexus_test";
const PG_DB = "nexus_test";

// Every table in the public schema, generically -- avoids hand-maintaining
// a table list here that would silently drift from db/migrations/postgres.
const TRUNCATE_ALL_TABLES_SQL = `
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('TRUNCATE TABLE %I CASCADE', t);
  END LOOP;
END $$;
`;

let stack;
let fixture;
let dumpText = "";

before(async () => {
  const fixtureText = await readFile(new URL("./fixtures/synthetic-backup.json", import.meta.url), "utf8");
  fixture = JSON.parse(fixtureText);
  stack = await startPostgresStack({ port: 4177, pgPort: 25434 });
});

after(async () => {
  if (stack?.available) await stack.stop();
});

function dockerExec(execArgs, options = {}) {
  return spawnSync("docker", ["exec", ...execArgs], {
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 10,
    ...options,
  });
}

test("postgres backup/restore: seeds a known baseline via /api/import", async (t) => {
  if (!stack.available) return t.skip(stack.reason);
  const response = await fetch(`${stack.baseUrl}/api/import`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      operation: "restore",
      filename: "synthetic-backup.json",
      snapshot: fixture,
      confirmation: "IMPORTIEREN",
    }),
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.dataImport.status, "Erfolgreich");
});

test("postgres backup/restore: produces a fresh pg_dump matching the backup container's flags", (t) => {
  if (!stack.available) return t.skip(stack.reason);
  // --clean --if-exists mirrors docker-compose.yml's `backup` service
  // (POSTGRES_EXTRA_OPTS) exactly -- see prodrigestivill/postgres-backup-local's
  // backup.sh: `pg_dump -d "${DB}" -f "${FILE}" ${POSTGRES_EXTRA_OPTS}`.
  const result = dockerExec([
    "-e", `PGPASSWORD=${PG_PASSWORD}`, stack.containerName,
    "pg_dump", "--clean", "--if-exists", "-U", PG_USER, "-d", PG_DB,
  ]);
  assert.equal(result.status, 0, `pg_dump failed:\n${result.stderr}`);
  assert.match(result.stdout, /PostgreSQL database dump/);
  assert.match(result.stdout, /DROP TABLE IF EXISTS/i, "expected --clean --if-exists to produce DROP statements");
  assert.match(result.stdout, /fixture-project-1/, "expected the dump to contain the seeded fixture data");
  dumpText = result.stdout;
});

test("postgres backup/restore: simulates total data loss by truncating every table", (t) => {
  if (!stack.available) return t.skip(stack.reason);
  const wipe = dockerExec([
    "-e", `PGPASSWORD=${PG_PASSWORD}`, stack.containerName,
    "psql", "-U", PG_USER, "-d", PG_DB, "-v", "ON_ERROR_STOP=1", "-c", TRUNCATE_ALL_TABLES_SQL,
  ]);
  assert.equal(wipe.status, 0, `wipe failed:\n${wipe.stderr}`);

  // Direct-SQL check, not fetch() -- see the restore test below for why no
  // HTTP request may touch the app between this wipe and the restore.
  const count = dockerExec([
    "-e", `PGPASSWORD=${PG_PASSWORD}`, stack.containerName,
    "psql", "-U", PG_USER, "-d", PG_DB, "-v", "ON_ERROR_STOP=1", "-tAc", "SELECT count(*) FROM projects",
  ]);
  assert.equal(count.stdout.trim(), "0", "expected the projects table to be empty after the simulated data loss");
});

test("postgres backup/restore: the documented restore command runs cleanly on the already-migrated schema", (t) => {
  if (!stack.available) return t.skip(stack.reason);
  // IMPORTANT: this test makes no fetch() call between the wipe above and
  // this restore. app/api/counters/pfand/route.ts calls
  // ensureCounterStorage() on every request, which -- unlike content-store's
  // one-shot, memoized ensureContentStorage() -- unconditionally re-runs an
  // `INSERT ... ON CONFLICT (id) DO NOTHING` that recreates a default
  // 17-bottle "pfand" counter row whenever that row is missing. Hitting
  // that route between the wipe and the restore would leave a stray row in
  // place for the restore to collide with, corrupting this test's result.
  // Seeding via /api/import in the first test above already fired (and
  // thereby permanently no-opped) ensureContentStorage() for this server
  // process, but ensureCounterStorage() has no such guard -- so it's the
  // "don't touch the app" rule that keeps this safe, not that cache.
  //
  // Mirrors SELF_HOSTING.md's documented command exactly, minus gunzip
  // (this test's dump is produced uncompressed on purpose -- see the file
  // header, compression is orthogonal to what's being tested here) and
  // using plain `docker exec` in place of `docker compose exec` (`-i` here
  // does what compose's `-T` does: no pseudo-tty, stdin attached):
  //   gunzip -c backups/postgres/last/nexus-latest.sql.gz | \
  //     docker compose exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
  const restore = dockerExec(
    ["-i", "-e", `PGPASSWORD=${PG_PASSWORD}`, stack.containerName, "psql", "-U", PG_USER, "-d", PG_DB],
    { input: dumpText },
  );

  assert.equal(
    restore.status,
    0,
    `Documented restore command exited ${restore.status}, expected 0.\n--- stderr ---\n${restore.stderr}`,
  );
  assert.equal(
    restore.stderr.trim(),
    "",
    "expected a clean restore with --clean --if-exists dumps (no 'already exists' / FK-violation noise) -- " +
      `any stderr here means the --clean fix stopped working.\n--- stderr ---\n${restore.stderr}`,
  );
});

test("postgres backup/restore: restored data matches the pre-loss state via the running app", async (t) => {
  if (!stack.available) return t.skip(stack.reason);

  const projects = await (await fetch(`${stack.baseUrl}/api/projects`)).json();
  assert.deepEqual(projects.projects.map((project) => project.id), ["fixture-project-1"]);

  const tasks = await (await fetch(`${stack.baseUrl}/api/tasks`)).json();
  assert.deepEqual(tasks.tasks.map((task) => task.id), ["fixture-task-1"]);

  const knowledge = await (await fetch(`${stack.baseUrl}/api/knowledge`)).json();
  assert.deepEqual(knowledge.items.map((item) => item.id), ["fixture-knowledge-1"]);

  const counterResponse = await (await fetch(`${stack.baseUrl}/api/counters/pfand`)).json();
  assert.equal(counterResponse.counter.currentCount, 5);
  assert.equal(counterResponse.counter.events.length, 1);
});

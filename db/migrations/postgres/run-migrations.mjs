#!/usr/bin/env node
// Applies db/migrations/postgres/*.sql in filename order, tracking what's
// already run in a `schema_migrations` table. Run explicitly as its own
// Docker Compose step (see docker-compose.yml's `migrate` service) rather
// than lazily on first request — unlike D1's per-store ensureXStorage()
// pattern, Compose has a natural "run once before the app starts" hook, and
// an explicit, observable, fail-fast migration step is more debuggable for
// self-hosted ops.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Client } = pg;
const migrationsDir = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL ist nicht gesetzt — Migration abgebrochen.");
    process.exit(1);
  }

  const client = new Client({ connectionString });
  await client.connect();

  try {
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
    )`);

    const files = (await readdir(migrationsDir))
      .filter((name) => name.endsWith(".sql"))
      .sort();

    const { rows: applied } = await client.query("SELECT id FROM schema_migrations");
    const appliedIds = new Set(applied.map((row) => row.id));

    let ranAny = false;
    for (const file of files) {
      const id = file.replace(/\.sql$/, "");
      if (appliedIds.has(id)) {
        console.log(`skip  ${id} (already applied)`);
        continue;
      }

      const sql = await readFile(path.join(migrationsDir, file), "utf8");
      console.log(`apply ${id} ...`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (id) VALUES ($1)", [id]);
        await client.query("COMMIT");
        console.log(`done  ${id}`);
        ranAny = true;
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`Migration ${id} fehlgeschlagen: ${error instanceof Error ? error.message : error}`);
      }
    }

    console.log(ranAny ? "Migrationen abgeschlossen." : "Keine neuen Migrationen — bereits aktuell.");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

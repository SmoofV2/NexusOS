import pg from "pg";
import type { SqlDatabase, SqlStatement } from "./types";

const { Pool } = pg;

let pool: InstanceType<typeof Pool> | null = null;

function getPool(): InstanceType<typeof Pool> {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL ist nicht gesetzt. Für den self-hosted Betrieb muss die Postgres-Verbindung über .env konfiguriert sein.",
    );
  }
  pool = new Pool({ connectionString, max: 5 });
  return pool;
}

/**
 * Translates SQLite-style `?` positional placeholders into Postgres-style
 * `$1, $2, ...`. Safe by inspection: no SQL string in this codebase embeds a
 * literal `?` inside a quoted value. If that ever changes, this needs a real
 * tokenizer instead of a sequential regex replace.
 */
function toPostgresText(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

type Queryable = { query(text: string, values: unknown[]): Promise<{ rows: unknown[] }> };

/**
 * A statement carries its own sql text + bound args and knows how to run
 * itself against any Queryable (the shared pool, or a single transaction
 * client during `.batch()`). This is what lets `.batch()` execute every
 * statement on one client inside one BEGIN/COMMIT — required for D1-style
 * all-or-nothing batch semantics (see `restoreBackup()` in backup-store.ts).
 */
class PostgresStatement implements SqlStatement {
  constructor(
    private readonly sql: string,
    private readonly args: unknown[] = [],
  ) {}

  bind(...args: unknown[]): SqlStatement {
    return new PostgresStatement(this.sql, args);
  }

  async execute(target: Queryable): Promise<unknown[]> {
    const { rows } = await target.query(toPostgresText(this.sql), this.args);
    return rows;
  }

  async first<T = unknown>(): Promise<T | null> {
    const rows = await this.execute(getPool());
    return (rows[0] as T | undefined) ?? null;
  }

  async all<T = unknown>(): Promise<{ results: T[] }> {
    const rows = await this.execute(getPool());
    return { results: rows as T[] };
  }

  async run(): Promise<{ success: boolean }> {
    await this.execute(getPool());
    return { success: true };
  }
}

export function getSqlDatabase(): SqlDatabase {
  return {
    prepare(sql: string): SqlStatement {
      return new PostgresStatement(sql);
    },
    async batch<T = unknown>(statements: SqlStatement[]): Promise<T[]> {
      const client = await getPool().connect();
      try {
        await client.query("BEGIN", []);
        const results: T[] = [];
        for (const statement of statements) {
          if (!(statement instanceof PostgresStatement)) {
            throw new Error("db.batch() erwartet Statements aus derselben Postgres-Verbindung.");
          }
          const rows = await statement.execute(client as unknown as Queryable);
          results.push({ results: rows, success: true } as T);
        }
        await client.query("COMMIT", []);
        return results;
      } catch (error) {
        await client.query("ROLLBACK", []);
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

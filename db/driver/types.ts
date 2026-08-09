/**
 * Portable SQL driver interface. Mirrors the shape Cloudflare D1 already
 * exposes so every store module (db/*-store.ts) stays unchanged whether it
 * runs against D1 (cloud) or Postgres (self-hosted) — only the concrete
 * implementation behind `getSqlDatabase()` differs.
 */

export interface SqlStatement {
  bind(...args: unknown[]): SqlStatement;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
}

export interface SqlDatabase {
  prepare(sql: string): SqlStatement;
  batch<T = unknown>(statements: SqlStatement[]): Promise<T[]>;
}

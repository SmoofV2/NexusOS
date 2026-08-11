-- NEXUS OS V3 — Finance schema (migration 0002)
--
-- Mirrors the raw SQL db/finance-store.ts runs against D1 (same pattern as
-- every other store — see 0001_init.sql's header comment). Account
-- balances and budget usage are computed on read via SUM over
-- finance_transactions rather than maintained incrementally — unlike the
-- Pfand counter, there's no idempotency/Siri-shortcut requirement here,
-- and SUM-on-read stays correct automatically when transactions are
-- edited or deleted.

CREATE TABLE IF NOT EXISTS finance_accounts (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Girokonto',
  currency TEXT NOT NULL DEFAULT 'EUR',
  opening_balance_cents INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);

CREATE TABLE IF NOT EXISTS finance_categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'Ausgabe',
  tone TEXT NOT NULL DEFAULT 'violet',
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);

CREATE TABLE IF NOT EXISTS finance_transactions (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES finance_accounts(id),
  category_id TEXT REFERENCES finance_categories(id),
  amount_cents INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  occurred_at TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'App',
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE INDEX IF NOT EXISTS idx_finance_transactions_account_time ON finance_transactions (account_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_finance_transactions_category_time ON finance_transactions (category_id, occurred_at);

CREATE TABLE IF NOT EXISTS finance_budgets (
  id TEXT PRIMARY KEY NOT NULL,
  category_id TEXT NOT NULL REFERENCES finance_categories(id),
  period_key TEXT NOT NULL,
  limit_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_finance_budgets_category_period ON finance_budgets (category_id, period_key);

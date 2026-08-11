import { getSqlDatabase } from "nexus:db-driver";

export type FinanceAccount = {
  id: string;
  name: string;
  type: string;
  currency: string;
  openingBalanceCents: number;
  createdAt: string;
  updatedAt: string;
};

export type FinanceAccountWithBalance = FinanceAccount & { balanceCents: number };

export type FinanceCategory = {
  id: string;
  name: string;
  kind: string;
  tone: string;
  createdAt: string;
};

export type FinanceTransaction = {
  id: string;
  accountId: string;
  categoryId: string | null;
  amountCents: number;
  description: string;
  occurredAt: string;
  source: string;
  createdAt: string;
  updatedAt: string;
};

export type FinanceBudget = {
  id: string;
  categoryId: string;
  periodKey: string;
  limitCents: number;
  createdAt: string;
  updatedAt: string;
};

export type FinanceBudgetProgress = FinanceBudget & { spentCents: number };

type AccountRow = {
  id: string;
  name: string;
  type: string;
  currency: string;
  opening_balance_cents: number;
  created_at: string;
  updated_at: string;
};

type AccountBalanceRow = AccountRow & { balance_cents: number };

type CategoryRow = {
  id: string;
  name: string;
  kind: string;
  tone: string;
  created_at: string;
};

type TransactionRow = {
  id: string;
  account_id: string;
  category_id: string | null;
  amount_cents: number;
  description: string;
  occurred_at: string;
  source: string;
  created_at: string;
  updated_at: string;
};

type BudgetRow = {
  id: string;
  category_id: string;
  period_key: string;
  limit_cents: number;
  created_at: string;
  updated_at: string;
};

type BudgetProgressRow = BudgetRow & { spent_cents: number };

function database() {
  return getSqlDatabase();
}

let storageReady: Promise<void> | null = null;

async function initializeFinanceStorage() {
  const db = database();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS finance_accounts (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'Girokonto',
      currency TEXT NOT NULL DEFAULT 'EUR',
      opening_balance_cents INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS finance_categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'Ausgabe',
      tone TEXT NOT NULL DEFAULT 'violet',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS finance_transactions (
      id TEXT PRIMARY KEY NOT NULL,
      account_id TEXT NOT NULL,
      category_id TEXT,
      amount_cents INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      occurred_at TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'App',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (account_id) REFERENCES finance_accounts(id),
      FOREIGN KEY (category_id) REFERENCES finance_categories(id)
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_finance_transactions_account_time ON finance_transactions (account_id, occurred_at)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_finance_transactions_category_time ON finance_transactions (category_id, occurred_at)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS finance_budgets (
      id TEXT PRIMARY KEY NOT NULL,
      category_id TEXT NOT NULL,
      period_key TEXT NOT NULL,
      limit_cents INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES finance_categories(id)
    )`),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_finance_budgets_category_period ON finance_budgets (category_id, period_key)"),
  ]);
}

export function ensureFinanceStorage() {
  if (!storageReady) {
    storageReady = initializeFinanceStorage().catch((error) => {
      storageReady = null;
      throw error;
    });
  }
  return storageReady;
}

function accountFromRow(row: AccountRow): FinanceAccount {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    currency: row.currency,
    openingBalanceCents: row.opening_balance_cents,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function categoryFromRow(row: CategoryRow): FinanceCategory {
  return { id: row.id, name: row.name, kind: row.kind, tone: row.tone, createdAt: row.created_at };
}

function transactionFromRow(row: TransactionRow): FinanceTransaction {
  return {
    id: row.id,
    accountId: row.account_id,
    categoryId: row.category_id,
    amountCents: row.amount_cents,
    description: row.description,
    occurredAt: row.occurred_at,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function budgetFromRow(row: BudgetRow): FinanceBudget {
  return {
    id: row.id,
    categoryId: row.category_id,
    periodKey: row.period_key,
    limitCents: row.limit_cents,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// --- Accounts ---

export async function listAccountsWithBalances(): Promise<FinanceAccountWithBalance[]> {
  // CAST(...AS INTEGER) matters here: Postgres's SUM() over an INTEGER
  // column returns bigint, which node-postgres deserializes as a *string*
  // (avoids silent precision loss on real bigints) — D1/SQLite returns a
  // plain number either way. Verified against real Postgres: without the
  // cast, balanceCents came back as "97000" (string) instead of 97000.
  // The cast forces both backends back to a native number, using
  // ANSI-standard CAST syntax (not Postgres's `::integer` shorthand) so
  // the same SQL text still works on D1 too.
  const result = await database().prepare(`
    SELECT a.*, CAST(a.opening_balance_cents + COALESCE(SUM(t.amount_cents), 0) AS INTEGER) AS balance_cents
    FROM finance_accounts a
    LEFT JOIN finance_transactions t ON t.account_id = a.id
    GROUP BY a.id
    ORDER BY a.name ASC
  `).all<AccountBalanceRow>();
  return result.results.map((row) => ({ ...accountFromRow(row), balanceCents: row.balance_cents }));
}

export async function createAccount(input: Omit<FinanceAccount, "createdAt" | "updatedAt">) {
  await database().prepare(`INSERT INTO finance_accounts
    (id, name, type, currency, opening_balance_cents) VALUES (?, ?, ?, ?, ?)`)
    .bind(input.id, input.name, input.type, input.currency, input.openingBalanceCents)
    .run();
  const row = await database().prepare("SELECT * FROM finance_accounts WHERE id = ?").bind(input.id).first<AccountRow>();
  if (!row) throw new Error("Das Konto konnte nicht gespeichert werden.");
  return accountFromRow(row);
}

export async function updateAccount(
  id: string,
  input: Pick<FinanceAccount, "name" | "type" | "currency" | "openingBalanceCents">,
) {
  const updated = await database().prepare(`UPDATE finance_accounts SET
    name = ?, type = ?, currency = ?, opening_balance_cents = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? RETURNING id`)
    .bind(input.name, input.type, input.currency, input.openingBalanceCents, id)
    .first<{ id: string }>();
  if (!updated) return null;
  const row = await database().prepare("SELECT * FROM finance_accounts WHERE id = ?").bind(id).first<AccountRow>();
  return row ? accountFromRow(row) : null;
}

export async function deleteAccount(id: string) {
  const row = await database().prepare("SELECT * FROM finance_accounts WHERE id = ?").bind(id).first<AccountRow>();
  if (!row) return null;
  // Delete dependents first — D1/SQLite doesn't enforce FKs by default, but
  // Postgres does, so this order matters for portability (same reasoning
  // as backup-store.ts's restoreBackup()).
  await database().prepare("DELETE FROM finance_transactions WHERE account_id = ?").bind(id).run();
  await database().prepare("DELETE FROM finance_accounts WHERE id = ?").bind(id).run();
  return accountFromRow(row);
}

// --- Categories ---

export async function listCategories(): Promise<FinanceCategory[]> {
  const result = await database().prepare("SELECT * FROM finance_categories ORDER BY kind ASC, name ASC").all<CategoryRow>();
  return result.results.map(categoryFromRow);
}

export async function createCategory(input: Omit<FinanceCategory, "createdAt">) {
  await database().prepare("INSERT INTO finance_categories (id, name, kind, tone) VALUES (?, ?, ?, ?)")
    .bind(input.id, input.name, input.kind, input.tone)
    .run();
  const row = await database().prepare("SELECT * FROM finance_categories WHERE id = ?").bind(input.id).first<CategoryRow>();
  if (!row) throw new Error("Die Kategorie konnte nicht gespeichert werden.");
  return categoryFromRow(row);
}

export async function deleteCategory(id: string) {
  const row = await database().prepare("SELECT * FROM finance_categories WHERE id = ?").bind(id).first<CategoryRow>();
  if (!row) return null;
  // Transactions keep existing (become "uncategorized"); budgets require a
  // category, so those are removed outright.
  await database().prepare("UPDATE finance_transactions SET category_id = NULL WHERE category_id = ?").bind(id).run();
  await database().prepare("DELETE FROM finance_budgets WHERE category_id = ?").bind(id).run();
  await database().prepare("DELETE FROM finance_categories WHERE id = ?").bind(id).run();
  return categoryFromRow(row);
}

// --- Transactions ---

export async function listTransactions(filters: {
  accountId?: string;
  categoryId?: string;
  month?: string;
} = {}): Promise<FinanceTransaction[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filters.accountId) {
    conditions.push("account_id = ?");
    params.push(filters.accountId);
  }
  if (filters.categoryId) {
    conditions.push("category_id = ?");
    params.push(filters.categoryId);
  }
  if (filters.month) {
    conditions.push("occurred_at LIKE ?");
    params.push(`${filters.month}%`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const result = await database()
    .prepare(`SELECT * FROM finance_transactions ${where} ORDER BY occurred_at DESC, created_at DESC LIMIT 500`)
    .bind(...params)
    .all<TransactionRow>();
  return result.results.map(transactionFromRow);
}

export async function createTransaction(input: Omit<FinanceTransaction, "createdAt" | "updatedAt">) {
  await database().prepare(`INSERT INTO finance_transactions
    (id, account_id, category_id, amount_cents, description, occurred_at, source)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(input.id, input.accountId, input.categoryId, input.amountCents, input.description, input.occurredAt, input.source)
    .run();
  const row = await database().prepare("SELECT * FROM finance_transactions WHERE id = ?").bind(input.id).first<TransactionRow>();
  if (!row) throw new Error("Die Transaktion konnte nicht gespeichert werden.");
  return transactionFromRow(row);
}

export async function updateTransaction(
  id: string,
  input: Pick<FinanceTransaction, "accountId" | "categoryId" | "amountCents" | "description" | "occurredAt">,
) {
  const updated = await database().prepare(`UPDATE finance_transactions SET
    account_id = ?, category_id = ?, amount_cents = ?, description = ?, occurred_at = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? RETURNING id`)
    .bind(input.accountId, input.categoryId, input.amountCents, input.description, input.occurredAt, id)
    .first<{ id: string }>();
  if (!updated) return null;
  const row = await database().prepare("SELECT * FROM finance_transactions WHERE id = ?").bind(id).first<TransactionRow>();
  return row ? transactionFromRow(row) : null;
}

export async function deleteTransaction(id: string) {
  const row = await database().prepare("SELECT * FROM finance_transactions WHERE id = ?").bind(id).first<TransactionRow>();
  if (!row) return null;
  await database().prepare("DELETE FROM finance_transactions WHERE id = ?").bind(id).run();
  return transactionFromRow(row);
}

// --- Budgets ---

export async function listBudgetProgress(periodKey: string): Promise<FinanceBudgetProgress[]> {
  // See listAccountsWithBalances() above for why the CAST is required.
  const result = await database().prepare(`
    SELECT b.*, CAST(COALESCE(SUM(CASE WHEN t.amount_cents < 0 THEN -t.amount_cents ELSE 0 END), 0) AS INTEGER) AS spent_cents
    FROM finance_budgets b
    LEFT JOIN finance_transactions t ON t.category_id = b.category_id AND t.occurred_at LIKE ?
    WHERE b.period_key = ?
    GROUP BY b.id
    ORDER BY b.created_at ASC
  `).bind(`${periodKey}%`, periodKey).all<BudgetProgressRow>();
  return result.results.map((row) => ({ ...budgetFromRow(row), spentCents: row.spent_cents }));
}

export async function upsertBudget(input: { id: string; categoryId: string; periodKey: string; limitCents: number }) {
  await database().prepare(`INSERT INTO finance_budgets (id, category_id, period_key, limit_cents)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (category_id, period_key) DO UPDATE SET
      limit_cents = excluded.limit_cents,
      updated_at = CURRENT_TIMESTAMP`)
    .bind(input.id, input.categoryId, input.periodKey, input.limitCents)
    .run();
  const row = await database().prepare("SELECT * FROM finance_budgets WHERE category_id = ? AND period_key = ?")
    .bind(input.categoryId, input.periodKey).first<BudgetRow>();
  if (!row) throw new Error("Das Budget konnte nicht gespeichert werden.");
  return budgetFromRow(row);
}

export async function deleteBudget(id: string) {
  const row = await database().prepare("SELECT * FROM finance_budgets WHERE id = ?").bind(id).first<BudgetRow>();
  if (!row) return null;
  await database().prepare("DELETE FROM finance_budgets WHERE id = ?").bind(id).run();
  return budgetFromRow(row);
}

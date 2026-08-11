"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- NEXUS uses reliable full-document navigation across workspaces. */

import {
  AlertTriangle,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Goal,
  LoaderCircle,
  PackageCheck,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  WalletCards,
} from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { NexusShell } from "./NexusShell";

type Account = {
  id: string;
  name: string;
  type: string;
  currency: string;
  openingBalanceCents: number;
  balanceCents: number;
};

type Category = { id: string; name: string; kind: string; tone: string };

type Transaction = {
  id: string;
  accountId: string;
  categoryId: string | null;
  amountCents: number;
  description: string;
  occurredAt: string;
  source: string;
};

type BudgetProgress = {
  id: string;
  categoryId: string;
  periodKey: string;
  limitCents: number;
  spentCents: number;
};

type PfandCounter = { currentCount: number; unitValueCents: number; currency: string };

const accountTypes = ["Girokonto", "Bargeld", "Sparkonto", "Kreditkarte", "Sonstiges"];
const categoryKinds = ["Ausgabe", "Einnahme"];

function money(cents: number, currency = "EUR") {
  return new Intl.NumberFormat("de-DE", { style: "currency", currency }).format(cents / 100);
}

function currentPeriod() {
  return new Date().toISOString().slice(0, 7);
}

function shiftPeriod(period: string, amount: number) {
  const [year, month] = period.split("-").map(Number);
  const date = new Date(year, month - 1 + amount, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function periodLabel(period: string) {
  const [year, month] = period.split("-").map(Number);
  return new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1));
}

export function FinanceCenter() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<BudgetProgress[]>([]);
  const [pfand, setPfand] = useState<PfandCounter | null>(null);
  const [period, setPeriod] = useState(currentPeriod);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [accountDraft, setAccountDraft] = useState({ name: "", type: "Girokonto", currency: "EUR", openingBalance: "0" });
  const [categoryDraft, setCategoryDraft] = useState({ name: "", kind: "Ausgabe" });
  const [transactionDraft, setTransactionDraft] = useState({
    accountId: "",
    categoryId: "",
    amount: "",
    direction: "Ausgabe",
    description: "",
    occurredAt: new Date().toISOString().slice(0, 10),
  });
  const [budgetDraft, setBudgetDraft] = useState({ categoryId: "", limit: "" });
  const [importAccountId, setImportAccountId] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function loadAll(currentPeriodKey: string) {
    // Deliberately no setLoading(true)/setError("") here as the first
    // statements — calling setState synchronously before the first await
    // inside an effect-triggered async call trips
    // react-hooks/set-state-in-effect. `loading` already defaults to true
    // for the initial load; later reloads (after a save) simply skip the
    // full-page spinner instead of flashing it on every mutation.
    try {
      const [accountsRes, categoriesRes, transactionsRes, budgetsRes, pfandRes] = await Promise.all([
        fetch("/api/finance/accounts", { cache: "no-store" }),
        fetch("/api/finance/categories", { cache: "no-store" }),
        fetch(`/api/finance/transactions?month=${currentPeriodKey}`, { cache: "no-store" }),
        fetch(`/api/finance/budgets?period=${currentPeriodKey}`, { cache: "no-store" }),
        fetch("/api/counters/pfand", { cache: "no-store" }),
      ]);
      const [accountsData, categoriesData, transactionsData, budgetsData, pfandData] = await Promise.all([
        accountsRes.json(), categoriesRes.json(), transactionsRes.json(), budgetsRes.json(), pfandRes.json(),
      ]);
      if (!accountsRes.ok) throw new Error(accountsData.error || "Konten nicht verfügbar");
      setAccounts(accountsData.accounts ?? []);
      setCategories(categoriesData.categories ?? []);
      setTransactions(transactionsData.transactions ?? []);
      setBudgets(budgetsData.budgets ?? []);
      if (pfandRes.ok && pfandData.counter) setPfand(pfandData.counter);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Finanzen nicht verfügbar");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Deferred via .then() rather than a bare `loadAll(period)` call —
    // otherwise react-hooks/set-state-in-effect flags it, since loadAll
    // sets state internally and the rule can't statically prove none of
    // that happens synchronously before the first await.
    Promise.resolve().then(() => loadAll(period));
  }, [period]);

  const categoryById = useMemo(() => new Map(categories.map((category) => [category.id, category])), [categories]);
  const accountById = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts]);
  const monthIncomeCents = transactions.filter((t) => t.amountCents > 0).reduce((sum, t) => sum + t.amountCents, 0);
  const monthExpenseCents = transactions.filter((t) => t.amountCents < 0).reduce((sum, t) => sum - t.amountCents, 0);
  const pfandValueCents = pfand ? pfand.currentCount * pfand.unitValueCents : 0;

  async function createAccount(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/finance/accounts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: accountDraft.name,
          type: accountDraft.type,
          currency: accountDraft.currency,
          openingBalanceCents: Math.round(Number.parseFloat(accountDraft.openingBalance || "0") * 100),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Konto konnte nicht gespeichert werden");
      setAccountDraft({ name: "", type: "Girokonto", currency: "EUR", openingBalance: "0" });
      await loadAll(period);
      showNotice("Konto wurde angelegt.");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Konto konnte nicht gespeichert werden");
    } finally {
      setSaving(false);
    }
  }

  async function deleteAccountById(id: string) {
    if (!window.confirm("Konto und alle zugehörigen Transaktionen wirklich löschen?")) return;
    await fetch(`/api/finance/accounts?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadAll(period);
    showNotice("Konto wurde gelöscht.");
  }

  async function createCategory(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/finance/categories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: categoryDraft.name, kind: categoryDraft.kind, tone: "violet" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kategorie konnte nicht gespeichert werden");
      setCategoryDraft({ name: "", kind: "Ausgabe" });
      await loadAll(period);
      showNotice("Kategorie wurde angelegt.");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Kategorie konnte nicht gespeichert werden");
    } finally {
      setSaving(false);
    }
  }

  async function deleteCategoryById(id: string) {
    if (!window.confirm("Kategorie wirklich löschen? Zugehörige Transaktionen bleiben erhalten, verlieren aber die Kategorie.")) return;
    await fetch(`/api/finance/categories?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadAll(period);
    showNotice("Kategorie wurde gelöscht.");
  }

  async function createTransaction(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const amount = Number.parseFloat(transactionDraft.amount);
    if (!Number.isFinite(amount) || amount === 0) {
      setError("Bitte einen gültigen Betrag angeben.");
      return;
    }
    setSaving(true);
    try {
      const signedCents = Math.round(Math.abs(amount) * 100) * (transactionDraft.direction === "Ausgabe" ? -1 : 1);
      const response = await fetch("/api/finance/transactions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          accountId: transactionDraft.accountId,
          categoryId: transactionDraft.categoryId || null,
          amountCents: signedCents,
          description: transactionDraft.description,
          occurredAt: transactionDraft.occurredAt,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Transaktion konnte nicht gespeichert werden");
      setTransactionDraft((current) => ({ ...current, amount: "", description: "" }));
      await loadAll(period);
      showNotice("Transaktion wurde gespeichert.");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Transaktion konnte nicht gespeichert werden");
    } finally {
      setSaving(false);
    }
  }

  async function deleteTransactionById(id: string) {
    await fetch(`/api/finance/transactions?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadAll(period);
    showNotice("Transaktion wurde gelöscht.");
  }

  async function createBudget(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const limit = Number.parseFloat(budgetDraft.limit);
    if (!budgetDraft.categoryId || !Number.isFinite(limit) || limit <= 0) {
      setError("Bitte Kategorie und ein gültiges Budget angeben.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/finance/budgets", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ categoryId: budgetDraft.categoryId, periodKey: period, limitCents: Math.round(limit * 100) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Budget konnte nicht gespeichert werden");
      setBudgetDraft({ categoryId: "", limit: "" });
      await loadAll(period);
      showNotice("Budget wurde gespeichert.");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Budget konnte nicht gespeichert werden");
    } finally {
      setSaving(false);
    }
  }

  async function deleteBudgetById(id: string) {
    await fetch(`/api/finance/budgets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadAll(period);
    showNotice("Budget wurde gelöscht.");
  }

  async function importCsv(event: FormEvent) {
    event.preventDefault();
    if (saving || !importFile || !importAccountId) return;
    setSaving(true);
    try {
      const csvText = await importFile.text();
      const response = await fetch("/api/finance/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ accountId: importAccountId, csvText }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Import fehlgeschlagen");
      setImportFile(null);
      await loadAll(period);
      showNotice(`${data.imported} Transaktionen importiert.`);
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Import fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  return (
    <NexusShell active="finance">
      <div className="module-page">
        <div className="module-breadcrumb"><a href="/">NEXUS</a><ChevronRight size={12} /><span>Finanzen</span></div>
        <header className="module-hero">
          <div className="module-title-group">
            <span className="module-page-icon"><WalletCards size={24} /></span>
            <div><p className="eyebrow">FINANCE CENTER</p><h1>Finanzen</h1><p>Konten, Kategorien und Budgets — dauerhaft in NEXUS gespeichert.</p></div>
          </div>
        </header>

        <section className="module-stat-strip">
          <article><span><WalletCards size={17} /></span><div><small>Verbundene Konten</small><strong>{accounts.length}</strong><p>{accounts.length ? "aktiv" : "noch keins angelegt"}</p></div></article>
          <article><span><CircleDollarSign size={17} /></span><div><small>Ausgaben ({periodLabel(period)})</small><strong>{money(monthExpenseCents)}</strong><p>{transactions.filter((t) => t.amountCents < 0).length} Buchungen</p></div></article>
          <article><span><BarChart3 size={17} /></span><div><small>Einnahmen ({periodLabel(period)})</small><strong>{money(monthIncomeCents)}</strong><p>{transactions.filter((t) => t.amountCents > 0).length} Buchungen</p></div></article>
          <article className="stat-accent"><span><PackageCheck size={17} /></span><div><small>Messbarer Pfandwert</small><strong>{pfand ? money(pfandValueCents, pfand.currency) : "…"}</strong><p>Live aus dem Counter</p></div></article>
        </section>

        {error && <p className="module-hint module-error"><AlertTriangle size={14} />{error}</p>}

        <div className="finance-callout"><ShieldCheck size={19} /><span><strong>Finanzen bleiben getrennt von Countern.</strong><small>Pfand liefert einen messbaren Wert, ist aber kein Sparprojekt. Deshalb erscheint es hier nur als Wertquelle.</small></span><a href="/counter">Counter öffnen <ChevronRight size={14} /></a></div>

        {loading ? (
          <div className="calendar-loading"><LoaderCircle className="spinner-icon" size={24} />Finanzen werden geladen</div>
        ) : (
          <>
            {/* Accounts */}
            <section className="module-table-card">
              <div className="module-card-title"><div><p className="eyebrow">KONTEN</p><h2>Übersicht &amp; Salden</h2></div><WalletCards size={18} /></div>
              {accounts.length ? accounts.map((account) => (
                <div className="finance-source-row" key={account.id}>
                  <span><WalletCards size={16} /></span>
                  <span><strong>{account.name}</strong><small>{account.type}</small></span>
                  <b>{money(account.balanceCents, account.currency)}</b>
                  <button type="button" onClick={() => deleteAccountById(account.id)} aria-label={`${account.name} löschen`}><Trash2 size={14} /></button>
                </div>
              )) : (
                <div className="finance-empty-row"><Plus size={16} /><span><strong>Noch kein Konto</strong><small>Leg dein erstes Konto unten an.</small></span></div>
              )}
              <form className="finance-inline-form" onSubmit={createAccount}>
                <input placeholder="Name (z.B. Girokonto)" value={accountDraft.name} maxLength={120}
                  onChange={(event) => setAccountDraft({ ...accountDraft, name: event.target.value })} required />
                <select value={accountDraft.type} onChange={(event) => setAccountDraft({ ...accountDraft, type: event.target.value })}>
                  {accountTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
                <input placeholder="Währung" value={accountDraft.currency} maxLength={8}
                  onChange={(event) => setAccountDraft({ ...accountDraft, currency: event.target.value.toUpperCase() })} />
                <input placeholder="Startsaldo" type="number" step="0.01" value={accountDraft.openingBalance}
                  onChange={(event) => setAccountDraft({ ...accountDraft, openingBalance: event.target.value })} />
                <button className="primary-button" disabled={saving}><Plus size={14} />Konto</button>
              </form>
            </section>

            {/* Categories + Budgets */}
            <section className="finance-page-grid">
              <article className="module-table-card">
                <div className="module-card-title"><div><p className="eyebrow">KATEGORIEN</p><h2>Einnahmen &amp; Ausgaben ordnen</h2></div><Goal size={18} /></div>
                {categories.length ? categories.map((category) => (
                  <div className="finance-source-row" key={category.id}>
                    <span><Goal size={16} /></span>
                    <span><strong>{category.name}</strong><small>{category.kind}</small></span>
                    <b />
                    <button type="button" onClick={() => deleteCategoryById(category.id)} aria-label={`${category.name} löschen`}><Trash2 size={14} /></button>
                  </div>
                )) : (
                  <div className="finance-empty-row"><Plus size={16} /><span><strong>Noch keine Kategorie</strong><small>Ordne Transaktionen nach dem Anlegen zu.</small></span></div>
                )}
                <form className="finance-inline-form" onSubmit={createCategory}>
                  <input placeholder="Name (z.B. Lebensmittel)" value={categoryDraft.name} maxLength={80}
                    onChange={(event) => setCategoryDraft({ ...categoryDraft, name: event.target.value })} required />
                  <select value={categoryDraft.kind} onChange={(event) => setCategoryDraft({ ...categoryDraft, kind: event.target.value })}>
                    {categoryKinds.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                  </select>
                  <button className="primary-button" disabled={saving}><Plus size={14} />Kategorie</button>
                </form>
              </article>

              <article className="finance-logic-card">
                <p className="eyebrow">BUDGETS</p>
                <h2>{periodLabel(period)}</h2>
                <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                  <button type="button" onClick={() => setPeriod((current) => shiftPeriod(current, -1))} aria-label="Vorheriger Monat"><ChevronLeft size={15} /></button>
                  <button type="button" onClick={() => setPeriod((current) => shiftPeriod(current, 1))} aria-label="Nächster Monat"><ChevronRight size={15} /></button>
                </div>
                {budgets.length ? budgets.map((budget) => {
                  const category = categoryById.get(budget.categoryId);
                  const ratio = budget.limitCents > 0 ? Math.min(1, budget.spentCents / budget.limitCents) : 0;
                  return (
                    <div key={budget.id}>
                      <p><strong>{category?.name ?? "Unbekannt"}</strong><small> {money(budget.spentCents)} / {money(budget.limitCents)}</small></p>
                      <div style={{ height: 6, borderRadius: 999, background: "var(--surface-3)", overflow: "hidden", marginBottom: 8 }}>
                        <div style={{ height: "100%", width: `${ratio * 100}%`, background: ratio >= 1 ? "var(--danger)" : "var(--accent)" }} />
                      </div>
                      <button type="button" onClick={() => deleteBudgetById(budget.id)} aria-label="Budget löschen"><Trash2 size={13} /></button>
                    </div>
                  );
                }) : <p><small>Noch kein Budget für diesen Monat.</small></p>}
                <form className="finance-inline-form" onSubmit={createBudget}>
                  <select value={budgetDraft.categoryId} onChange={(event) => setBudgetDraft({ ...budgetDraft, categoryId: event.target.value })} required>
                    <option value="">Kategorie wählen</option>
                    {categories.filter((c) => c.kind === "Ausgabe").map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                  <input placeholder="Limit" type="number" step="0.01" min="0.01" value={budgetDraft.limit}
                    onChange={(event) => setBudgetDraft({ ...budgetDraft, limit: event.target.value })} required />
                  <button className="primary-button" disabled={saving}><Plus size={14} />Budget</button>
                </form>
              </article>
            </section>

            {/* Transactions */}
            <section className="module-table-card">
              <div className="module-card-title"><div><p className="eyebrow">TRANSAKTIONEN</p><h2>{periodLabel(period)}</h2></div><CircleDollarSign size={18} /></div>
              {transactions.length ? transactions.map((transaction) => (
                <div className="finance-source-row" key={transaction.id}>
                  <span><CircleDollarSign size={16} /></span>
                  <span><strong>{transaction.description || "Ohne Beschreibung"}</strong><small>{accountById.get(transaction.accountId)?.name ?? "?"} · {categoryById.get(transaction.categoryId ?? "")?.name ?? "Unkategorisiert"} · {transaction.occurredAt}</small></span>
                  <b style={{ color: transaction.amountCents < 0 ? "var(--danger)" : "var(--positive)" }}>{money(transaction.amountCents, accountById.get(transaction.accountId)?.currency)}</b>
                  <button type="button" onClick={() => deleteTransactionById(transaction.id)} aria-label="Transaktion löschen"><Trash2 size={14} /></button>
                </div>
              )) : (
                <div className="finance-empty-row"><Plus size={16} /><span><strong>Noch keine Transaktion in diesem Monat</strong><small>Erfasse sie unten oder importiere eine CSV-Datei.</small></span></div>
              )}
              <form className="finance-inline-form" onSubmit={createTransaction}>
                <select value={transactionDraft.accountId} onChange={(event) => setTransactionDraft({ ...transactionDraft, accountId: event.target.value })} required>
                  <option value="">Konto wählen</option>
                  {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                </select>
                <select value={transactionDraft.categoryId} onChange={(event) => setTransactionDraft({ ...transactionDraft, categoryId: event.target.value })}>
                  <option value="">Keine Kategorie</option>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
                <select value={transactionDraft.direction} onChange={(event) => setTransactionDraft({ ...transactionDraft, direction: event.target.value })}>
                  {categoryKinds.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                </select>
                <input placeholder="Betrag" type="number" step="0.01" min="0.01" value={transactionDraft.amount}
                  onChange={(event) => setTransactionDraft({ ...transactionDraft, amount: event.target.value })} required />
                <input placeholder="Beschreibung" value={transactionDraft.description} maxLength={240}
                  onChange={(event) => setTransactionDraft({ ...transactionDraft, description: event.target.value })} />
                <input type="date" value={transactionDraft.occurredAt}
                  onChange={(event) => setTransactionDraft({ ...transactionDraft, occurredAt: event.target.value })} required />
                <button className="primary-button" disabled={saving}><Plus size={14} />Buchen</button>
              </form>
            </section>

            {/* CSV import */}
            <section className="module-table-card">
              <div className="module-card-title"><div><p className="eyebrow">IMPORT</p><h2>CSV-Datei einlesen</h2></div><Upload size={18} /></div>
              <p><small>Spalten: Datum (YYYY-MM-DD), Beschreibung, Betrag — mit oder ohne Kopfzeile.</small></p>
              <form className="finance-inline-form" onSubmit={importCsv}>
                <select value={importAccountId} onChange={(event) => setImportAccountId(event.target.value)} required>
                  <option value="">Zielkonto wählen</option>
                  {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                </select>
                <input type="file" accept=".csv,text/csv" onChange={(event) => setImportFile(event.target.files?.[0] ?? null)} required />
                <button className="primary-button" disabled={saving || !importFile || !importAccountId}><Upload size={14} />Importieren</button>
              </form>
            </section>
          </>
        )}

        <p className="module-hint"><ShieldCheck size={14} />Finanzdaten werden dauerhaft in NEXUS gespeichert und in neuen Backups mitgesichert.</p>
      </div>
      {notice && <div className="toast"><Check size={16} />{notice}</div>}
    </NexusShell>
  );
}

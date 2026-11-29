import Papa from 'papaparse';
import { db } from '../db/database';
import { logBackup } from '../db/operations';
import type {
  Account,
  AIRecommendation,
  Budget,
  Category,
  FinancialObligation,
  MonthlyReportRecord,
  RecurringRule,
  SavingsGoal,
  SettingRow,
  Transaction,
} from '../types/finance';
import { todayISO } from '../utils/format';

export interface FinExpenseBackupPayload {
  app: 'FinExpense';
  schemaVersion: number;
  exportedAt: string;
  data: {
    accounts: Account[];
    transactions: Transaction[];
    categories: Category[];
    budgets: Budget[];
    savingsGoals: SavingsGoal[];
    obligations: FinancialObligation[];
    recurringRules: RecurringRule[];
    aiRecommendations: AIRecommendation[];
    monthlyReports: MonthlyReportRecord[];
    settings: SettingRow[];
  };
}

export async function createFullBackupPayload(): Promise<FinExpenseBackupPayload> {
  const [
    accounts,
    transactions,
    categories,
    budgets,
    savingsGoals,
    obligations,
    recurringRules,
    aiRecommendations,
    monthlyReports,
    settings,
  ] = await Promise.all([
    db.accounts.toArray(),
    db.transactions.toArray(),
    db.categories.toArray(),
    db.budgets.toArray(),
    db.savingsGoals.toArray(),
    db.obligations.toArray(),
    db.recurringRules.toArray(),
    db.aiRecommendations.toArray(),
    db.monthlyReports.toArray(),
    db.settings.toArray(),
  ]);

  return {
    app: 'FinExpense',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: {
      accounts,
      transactions,
      categories,
      budgets,
      savingsGoals,
      obligations,
      recurringRules,
      aiRecommendations,
      monthlyReports,
      settings,
    },
  };
}

export function triggerFileDownload(content: string | Blob, filename: string, mimeType = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportFullBackupJSON(): Promise<string> {
  const payload = await createFullBackupPayload();
  const filename = `FinExpense_Backup_${todayISO()}.json`;
  triggerFileDownload(JSON.stringify(payload, null, 2), filename, 'application/json');

  const totalRecords =
    payload.data.accounts.length +
    payload.data.transactions.length +
    payload.data.budgets.length +
    payload.data.savingsGoals.length +
    payload.data.obligations.length;

  await logBackup({
    type: 'full_json',
    filename,
    recordCount: totalRecords,
  });

  return filename;
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  payload?: FinExpenseBackupPayload;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Invalid JSON structure.' };
  }
  const obj = raw as Partial<FinExpenseBackupPayload>;
  if (obj.app !== 'FinExpense' || !obj.data) {
    return { valid: false, error: 'File is not a valid FinExpense backup.' };
  }
  const d = obj.data;
  if (!Array.isArray(d.accounts) || !Array.isArray(d.transactions) || !Array.isArray(d.categories)) {
    return { valid: false, error: 'Backup is missing required tables (accounts, transactions, or categories).' };
  }
  return { valid: true, payload: obj as FinExpenseBackupPayload };
}

export async function restoreBackupPayload(
  payload: FinExpenseBackupPayload,
  mode: 'replace' | 'merge',
  filename: string
): Promise<number> {
  const d = payload.data;

  await db.transaction(
    'rw',
    [
      db.accounts,
      db.transactions,
      db.categories,
      db.budgets,
      db.savingsGoals,
      db.obligations,
      db.recurringRules,
      db.aiRecommendations,
      db.monthlyReports,
      db.settings,
    ],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.accounts.clear(),
          db.transactions.clear(),
          db.categories.clear(),
          db.budgets.clear(),
          db.savingsGoals.clear(),
          db.obligations.clear(),
          db.recurringRules.clear(),
          db.aiRecommendations.clear(),
          db.monthlyReports.clear(),
          db.settings.clear(),
        ]);

        if (d.accounts?.length) await db.accounts.bulkAdd(d.accounts);
        if (d.transactions?.length) await db.transactions.bulkAdd(d.transactions);
        if (d.categories?.length) await db.categories.bulkAdd(d.categories);
        if (d.budgets?.length) await db.budgets.bulkAdd(d.budgets);
        if (d.savingsGoals?.length) await db.savingsGoals.bulkAdd(d.savingsGoals);
        if (d.obligations?.length) await db.obligations.bulkAdd(d.obligations);
        if (d.recurringRules?.length) await db.recurringRules.bulkAdd(d.recurringRules);
        if (d.aiRecommendations?.length) await db.aiRecommendations.bulkAdd(d.aiRecommendations);
        if (d.monthlyReports?.length) await db.monthlyReports.bulkAdd(d.monthlyReports);
        if (d.settings?.length) await db.settings.bulkAdd(d.settings);
      } else {
        // Merge: bulkPut updates/inserts without wiping non-conflicting local records
        if (d.accounts?.length) await db.accounts.bulkPut(d.accounts);
        if (d.transactions?.length) await db.transactions.bulkPut(d.transactions);
        if (d.categories?.length) await db.categories.bulkPut(d.categories);
        if (d.budgets?.length) await db.budgets.bulkPut(d.budgets);
        if (d.savingsGoals?.length) await db.savingsGoals.bulkPut(d.savingsGoals);
        if (d.obligations?.length) await db.obligations.bulkPut(d.obligations);
        if (d.recurringRules?.length) await db.recurringRules.bulkPut(d.recurringRules);
        if (d.aiRecommendations?.length) await db.aiRecommendations.bulkPut(d.aiRecommendations);
        if (d.monthlyReports?.length) await db.monthlyReports.bulkPut(d.monthlyReports);
        if (d.settings?.length) await db.settings.bulkPut(d.settings);
      }
    }
  );

  const totalRestored =
    (d.accounts?.length ?? 0) +
    (d.transactions?.length ?? 0) +
    (d.budgets?.length ?? 0) +
    (d.savingsGoals?.length ?? 0) +
    (d.obligations?.length ?? 0);

  await logBackup({
    type: 'restore',
    filename,
    recordCount: totalRestored,
  });

  return totalRestored;
}

export async function exportTransactionsCSV(filter: 'income' | 'expense' | 'all'): Promise<string> {
  const [transactions, categories, accounts] = await Promise.all([
    db.transactions.orderBy('date').reverse().toArray(),
    db.categories.toArray(),
    db.accounts.toArray(),
  ]);

  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));

  const filtered =
    filter === 'all' ? transactions : transactions.filter((t) => t.type === filter);

  const rows = filtered.map((t) => ({
    Date: t.date,
    Type: t.type,
    Category: t.type === 'transfer' ? 'Transfer' : catMap.get(t.categoryId) ?? 'Uncategorized',
    Amount: t.amount,
    Account: accMap.get(t.accountId) ?? 'Unknown',
    TargetAccount: t.targetAccountId ? accMap.get(t.targetAccountId) ?? '' : '',
    Note: t.note ?? '',
  }));

  const csv = Papa.unparse(rows);
  const label =
    filter === 'income'
      ? 'Income_Records'
      : filter === 'expense'
        ? 'Expense_Records'
        : 'All_Transactions';
  const filename = `FinExpense_${label}_${todayISO()}.csv`;

  triggerFileDownload(csv, filename, 'text/csv;charset=utf-8;');

  await logBackup({
    type: filter === 'income' ? 'csv_income' : filter === 'expense' ? 'csv_expense' : 'csv_all',
    filename,
    recordCount: rows.length,
  });

  return filename;
}

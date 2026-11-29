import Dexie, { type Table } from 'dexie';
import type {
  Account,
  AIRecommendation,
  BackupLogEntry,
  Budget,
  Category,
  FinancialObligation,
  MonthlyReportRecord,
  RecurringRule,
  SavingsGoal,
  SettingRow,
  Transaction,
} from '../types/finance';

export class FinExpenseDB extends Dexie {
  accounts!: Table<Account, string>;
  transactions!: Table<Transaction, string>;
  categories!: Table<Category, string>;
  budgets!: Table<Budget, string>;
  savingsGoals!: Table<SavingsGoal, string>;
  obligations!: Table<FinancialObligation, string>;
  recurringRules!: Table<RecurringRule, string>;
  aiRecommendations!: Table<AIRecommendation, string>;
  monthlyReports!: Table<MonthlyReportRecord, string>;
  settings!: Table<SettingRow, string>;
  backupLog!: Table<BackupLogEntry, string>;

  constructor() {
    super('FinExpenseDB');

    this.version(1).stores({
      accounts: 'id, name, type, createdAt',
      transactions: 'id, type, categoryId, accountId, targetAccountId, date, createdAt',
      categories: 'id, name, type, isDefault',
      budgets: 'id, categoryId, period, startDate',
      savingsGoals: 'id, name, deadline, createdAt',
      obligations: 'id, name, dueDate, isPaid, categoryId',
      recurringRules: 'id, type, categoryId, accountId, nextRunDate, isActive',
      aiRecommendations: 'id, type, monthKey, generatedAt',
      monthlyReports: 'id, monthKey, generatedAt',
      settings: 'key',
      backupLog: 'id, date, type',
    });
  }
}

export const db = new FinExpenseDB();

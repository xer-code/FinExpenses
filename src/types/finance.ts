export type AccountType = 'cash' | 'bank' | 'mobile' | 'savings';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  balance: number;
  currency: string;
  color?: string;
  createdAt: string;
  updatedAt: string;
}

export type TransactionType = 'income' | 'expense' | 'transfer';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  accountId: string;
  targetAccountId?: string;
  date: string; // YYYY-MM-DD
  note: string;
  isRecurring?: boolean;
  recurringRuleId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
  isEssential?: boolean;
  isDefault: boolean;
}

export interface Budget {
  id: string;
  categoryId: string; // 'all' or specific categoryId
  amount: number;
  period: 'monthly' | 'weekly';
  startDate: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string; // YYYY-MM-DD
  color?: string;
  createdAt: string;
}

export interface FinancialObligation {
  id: string;
  name: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  frequency: 'once' | 'weekly' | 'monthly' | 'yearly';
  isPaid: boolean;
  categoryId: string;
  accountId?: string;
  paidTransactionId?: string;
  createdAt: string;
}

export interface RecurringRule {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  categoryId: string;
  accountId: string;
  note: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  nextRunDate: string; // YYYY-MM-DD
  isActive: boolean;
  createdAt: string;
}

export interface AIRecommendation {
  id: string;
  type:
    | 'spending_analysis'
    | 'monthly_assessment'
    | 'expense_reduction'
    | 'budget_suggestion'
    | 'affordability'
    | 'accountability'
    | 'next_month_plan';
  prompt?: string;
  content: string;
  monthKey: string; // YYYY-MM
  provider: 'openai' | 'ollama' | 'local';
  generatedAt: string;
}

export interface MonthlyReportRecord {
  id: string;
  monthKey: string; // YYYY-MM
  openingBalance: number;
  totalIncome: number;
  totalExpenses: number;
  netCashFlow: number;
  closingBalance: number;
  savingsContributions: number;
  generatedAt: string;
}

export type AIProvider = 'openai' | 'ollama' | 'none';
export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';

export interface AppSettings {
  currency: string;
  currencySymbol: string;
  dateFormat: DateFormatOption;
  financialMonthStartDay: number; // 1-28
  theme: 'light' | 'dark' | 'system';
  aiProvider: AIProvider;
  openaiApiKey: string;
  openaiModel: string;
  ollamaUrl: string;
  ollamaModel: string;
  aiIncludeBudgets: boolean;
  aiIncludeGoals: boolean;
  backupReminderDays: number;
  hasSeenLocalityNotice: boolean;
}

export interface BackupLogEntry {
  id: string;
  date: string;
  type: 'full_json' | 'csv_income' | 'csv_expense' | 'csv_all' | 'restore';
  filename: string;
  recordCount: number;
}

export interface SettingRow {
  key: string;
  value: unknown;
}

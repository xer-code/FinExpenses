import type { Account, AppSettings, Category } from '../types/finance';
import { db } from './database';

export const DEFAULT_SETTINGS: AppSettings = {
  currency: 'NGN',
  currencySymbol: '₦',
  dateFormat: 'DD/MM/YYYY',
  financialMonthStartDay: 1,
  theme: 'light',
  aiProvider: 'none',
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'llama3.2',
  aiIncludeBudgets: true,
  aiIncludeGoals: true,
  backupReminderDays: 7,
  hasSeenLocalityNotice: false,
};

export const DEFAULT_CATEGORIES: Category[] = [
  // Income
  { id: 'cat_salary', name: 'Salary', type: 'income', icon: 'Briefcase', color: '#10b981', isDefault: true },
  { id: 'cat_freelance', name: 'Freelance & Side Hustle', type: 'income', icon: 'Laptop', color: '#06b6d4', isDefault: true },
  { id: 'cat_business', name: 'Business Income', type: 'income', icon: 'Store', color: '#3b82f6', isDefault: true },
  { id: 'cat_investments', name: 'Investments & Dividends', type: 'income', icon: 'TrendingUp', color: '#8b5cf6', isDefault: true },
  { id: 'cat_gifts_in', name: 'Gifts & Refunds', type: 'income', icon: 'Gift', color: '#ec4899', isDefault: true },
  { id: 'cat_other_in', name: 'Other Income', type: 'income', icon: 'PlusCircle', color: '#64748b', isDefault: true },

  // Expense (Essential)
  { id: 'cat_food', name: 'Food & Groceries', type: 'expense', icon: 'Utensils', color: '#f97316', isEssential: true, isDefault: true },
  { id: 'cat_rent', name: 'Rent & Housing', type: 'expense', icon: 'Home', color: '#ef4444', isEssential: true, isDefault: true },
  { id: 'cat_utilities', name: 'Utilities & Power', type: 'expense', icon: 'Zap', color: '#eab308', isEssential: true, isDefault: true },
  { id: 'cat_transport', name: 'Transport & Fuel', type: 'expense', icon: 'Car', color: '#3b82f6', isEssential: true, isDefault: true },
  { id: 'cat_health', name: 'Healthcare & Pharmacy', type: 'expense', icon: 'HeartPulse', color: '#14b8a6', isEssential: true, isDefault: true },
  { id: 'cat_internet', name: 'Data & Airtime', type: 'expense', icon: 'Wifi', color: '#6366f1', isEssential: true, isDefault: true },
  { id: 'cat_education', name: 'Education', type: 'expense', icon: 'BookOpen', color: '#0ea5e9', isEssential: true, isDefault: true },

  // Expense (Non-Essential)
  { id: 'cat_dining', name: 'Dining Out & Takeout', type: 'expense', icon: 'Coffee', color: '#f43f5e', isEssential: false, isDefault: true },
  { id: 'cat_entertainment', name: 'Entertainment & Subscriptions', type: 'expense', icon: 'Film', color: '#a855f7', isEssential: false, isDefault: true },
  { id: 'cat_shopping', name: 'Shopping & Clothing', type: 'expense', icon: 'ShoppingBag', color: '#ec4899', isEssential: false, isDefault: true },
  { id: 'cat_family', name: 'Family & Support', type: 'expense', icon: 'Users', color: '#10b981', isEssential: false, isDefault: true },
  { id: 'cat_other_out', name: 'Miscellaneous', type: 'expense', icon: 'MoreHorizontal', color: '#64748b', isEssential: false, isDefault: true },
];

export const DEFAULT_ACCOUNTS: Account[] = [
  {
    id: 'acc_cash',
    name: 'Cash Wallet',
    type: 'cash',
    balance: 0,
    currency: 'NGN',
    color: '#10b981',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'acc_bank',
    name: 'Primary Bank Account',
    type: 'bank',
    balance: 0,
    currency: 'NGN',
    color: '#3b82f6',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    await db.transaction('rw', db.categories, db.accounts, db.settings, async () => {
      const categoryCount = await db.categories.count();
      if (categoryCount === 0) {
        await db.categories.bulkAdd(DEFAULT_CATEGORIES);
      }

      const accountCount = await db.accounts.count();
      if (accountCount === 0) {
        await db.accounts.bulkAdd(DEFAULT_ACCOUNTS);
      }

      const existingSettings = await db.settings.get('appSettings');
      if (!existingSettings) {
        await db.settings.put({ key: 'appSettings', value: DEFAULT_SETTINGS });
      }
    });
  })();

  return seedPromise;
}

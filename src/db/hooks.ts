import { useLiveQuery } from 'dexie-react-hooks';
import type { AppSettings } from '../types/finance';
import { db } from './database';
import { DEFAULT_SETTINGS } from './seed';

export function useAccounts() {
  return useLiveQuery(() => db.accounts.orderBy('createdAt').toArray(), []) ?? [];
}

export function useTransactions() {
  return (
    useLiveQuery(async () => {
      const list = await db.transactions.orderBy('date').reverse().toArray();
      return list;
    }, []) ?? []
  );
}

export function useCategories() {
  return useLiveQuery(() => db.categories.toArray(), []) ?? [];
}

export function useBudgets() {
  return useLiveQuery(() => db.budgets.toArray(), []) ?? [];
}

export function useSavingsGoals() {
  return useLiveQuery(() => db.savingsGoals.orderBy('createdAt').toArray(), []) ?? [];
}

export function useObligations() {
  return useLiveQuery(() => db.obligations.orderBy('dueDate').toArray(), []) ?? [];
}

export function useRecurringRules() {
  return useLiveQuery(() => db.recurringRules.toArray(), []) ?? [];
}

export function useAIRecommendations() {
  return useLiveQuery(() => db.aiRecommendations.orderBy('generatedAt').reverse().toArray(), []) ?? [];
}

export function useBackupLogs() {
  return useLiveQuery(() => db.backupLog.orderBy('date').reverse().toArray(), []) ?? [];
}

export function useAppSettings(): AppSettings {
  const row = useLiveQuery(() => db.settings.get('appSettings'), []);
  return (row?.value as AppSettings | undefined) ?? DEFAULT_SETTINGS;
}

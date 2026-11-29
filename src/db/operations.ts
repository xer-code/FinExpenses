import type {
  Account,
  AIRecommendation,
  AppSettings,
  BackupLogEntry,
  Budget,
  Category,
  FinancialObligation,
  RecurringRule,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { generateId, todayISO } from '../utils/format';
import { db } from './database';
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from './seed';

function applyBalanceDelta(
  balance: number,
  type: Transaction['type'],
  amount: number,
  role: 'source' | 'target',
  reverse = false
): number {
  const sign = reverse ? -1 : 1;
  if (type === 'income') {
    return balance + sign * amount;
  }
  if (type === 'expense') {
    return balance - sign * amount;
  }
  // transfer
  if (role === 'source') {
    return balance - sign * amount;
  }
  return balance + sign * amount;
}

export async function addTransaction(
  input: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Transaction> {
  const now = new Date().toISOString();
  const tx: Transaction = {
    ...input,
    id: generateId('tx'),
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', db.transactions, db.accounts, async () => {
    await db.transactions.add(tx);

    const sourceAcc = await db.accounts.get(tx.accountId);
    if (sourceAcc) {
      await db.accounts.update(sourceAcc.id, {
        balance: applyBalanceDelta(sourceAcc.balance, tx.type, tx.amount, 'source', false),
        updatedAt: now,
      });
    }

    if (tx.type === 'transfer' && tx.targetAccountId) {
      const targetAcc = await db.accounts.get(tx.targetAccountId);
      if (targetAcc) {
        await db.accounts.update(targetAcc.id, {
          balance: applyBalanceDelta(targetAcc.balance, tx.type, tx.amount, 'target', false),
          updatedAt: now,
        });
      }
    }
  });

  return tx;
}

export async function updateTransaction(
  id: string,
  updates: Partial<Omit<Transaction, 'id' | 'createdAt'>>
): Promise<void> {
  const now = new Date().toISOString();

  await db.transaction('rw', db.transactions, db.accounts, async () => {
    const existing = await db.transactions.get(id);
    if (!existing) throw new Error('Transaction not found');

    // Reverse existing balance effect
    const oldSource = await db.accounts.get(existing.accountId);
    if (oldSource) {
      await db.accounts.update(oldSource.id, {
        balance: applyBalanceDelta(oldSource.balance, existing.type, existing.amount, 'source', true),
        updatedAt: now,
      });
    }
    if (existing.type === 'transfer' && existing.targetAccountId) {
      const oldTarget = await db.accounts.get(existing.targetAccountId);
      if (oldTarget) {
        await db.accounts.update(oldTarget.id, {
          balance: applyBalanceDelta(oldTarget.balance, existing.type, existing.amount, 'target', true),
          updatedAt: now,
        });
      }
    }

    const updated: Transaction = {
      ...existing,
      ...updates,
      updatedAt: now,
    };

    await db.transactions.put(updated);

    // Apply new balance effect
    const newSource = await db.accounts.get(updated.accountId);
    if (newSource) {
      await db.accounts.update(newSource.id, {
        balance: applyBalanceDelta(newSource.balance, updated.type, updated.amount, 'source', false),
        updatedAt: now,
      });
    }
    if (updated.type === 'transfer' && updated.targetAccountId) {
      const newTarget = await db.accounts.get(updated.targetAccountId);
      if (newTarget) {
        await db.accounts.update(newTarget.id, {
          balance: applyBalanceDelta(newTarget.balance, updated.type, updated.amount, 'target', false),
          updatedAt: now,
        });
      }
    }
  });
}

export async function deleteTransaction(id: string): Promise<Transaction | undefined> {
  const now = new Date().toISOString();
  let deleted: Transaction | undefined;

  await db.transaction('rw', db.transactions, db.accounts, async () => {
    const existing = await db.transactions.get(id);
    if (!existing) return;
    deleted = existing;

    const sourceAcc = await db.accounts.get(existing.accountId);
    if (sourceAcc) {
      await db.accounts.update(sourceAcc.id, {
        balance: applyBalanceDelta(sourceAcc.balance, existing.type, existing.amount, 'source', true),
        updatedAt: now,
      });
    }

    if (existing.type === 'transfer' && existing.targetAccountId) {
      const targetAcc = await db.accounts.get(existing.targetAccountId);
      if (targetAcc) {
        await db.accounts.update(targetAcc.id, {
          balance: applyBalanceDelta(targetAcc.balance, existing.type, existing.amount, 'target', true),
          updatedAt: now,
        });
      }
    }

    await db.transactions.delete(id);
  });

  return deleted;
}

export async function saveAccount(account: Omit<Account, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<Account> {
  const now = new Date().toISOString();
  if (account.id) {
    const existing = await db.accounts.get(account.id);
    const updated: Account = {
      ...(existing ?? {
        id: account.id,
        createdAt: now,
      }),
      ...account,
      updatedAt: now,
    } as Account;
    await db.accounts.put(updated);
    return updated;
  }
  const created: Account = {
    ...account,
    id: generateId('acc'),
    createdAt: now,
    updatedAt: now,
  };
  await db.accounts.add(created);
  return created;
}

export async function deleteAccount(id: string): Promise<void> {
  await db.accounts.delete(id);
}

export async function saveCategory(cat: Omit<Category, 'id'> & { id?: string }): Promise<Category> {
  const item: Category = {
    ...cat,
    id: cat.id ?? generateId('cat'),
  };
  await db.categories.put(item);
  return item;
}

export async function saveBudget(budget: Omit<Budget, 'id' | 'createdAt'> & { id?: string }): Promise<Budget> {
  const item: Budget = {
    ...budget,
    id: budget.id ?? generateId('bdg'),
    createdAt: new Date().toISOString(),
  };
  await db.budgets.put(item);
  return item;
}

export async function deleteBudget(id: string): Promise<void> {
  await db.budgets.delete(id);
}

export async function saveSavingsGoal(goal: Omit<SavingsGoal, 'id' | 'createdAt'> & { id?: string }): Promise<SavingsGoal> {
  const existing = goal.id ? await db.savingsGoals.get(goal.id) : undefined;
  const item: SavingsGoal = {
    ...goal,
    id: goal.id ?? generateId('sav'),
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  await db.savingsGoals.put(item);
  return item;
}

export async function contributeToSavingsGoal(
  goalId: string,
  amount: number,
  accountId: string
): Promise<void> {
  await db.transaction('rw', db.savingsGoals, db.transactions, db.accounts, async () => {
    const goal = await db.savingsGoals.get(goalId);
    if (!goal) throw new Error('Savings goal not found');

    await db.savingsGoals.update(goalId, {
      currentAmount: goal.currentAmount + amount,
    });

    const now = new Date().toISOString();
    const tx: Transaction = {
      id: generateId('tx'),
      type: 'expense',
      amount,
      categoryId: 'cat_other_out',
      accountId,
      date: todayISO(),
      note: `Savings contribution: ${goal.name}`,
      createdAt: now,
      updatedAt: now,
    };
    await db.transactions.add(tx);

    const acc = await db.accounts.get(accountId);
    if (acc) {
      await db.accounts.update(accountId, {
        balance: acc.balance - amount,
        updatedAt: now,
      });
    }
  });
}

export async function deleteSavingsGoal(id: string): Promise<void> {
  await db.savingsGoals.delete(id);
}

export async function saveObligation(
  obligation: Omit<FinancialObligation, 'id' | 'createdAt'> & { id?: string }
): Promise<FinancialObligation> {
  const existing = obligation.id ? await db.obligations.get(obligation.id) : undefined;
  const item: FinancialObligation = {
    ...obligation,
    id: obligation.id ?? generateId('obl'),
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  await db.obligations.put(item);
  return item;
}

export async function markObligationPaid(obligationId: string, accountId: string): Promise<void> {
  await db.transaction('rw', db.obligations, db.transactions, db.accounts, async () => {
    const obl = await db.obligations.get(obligationId);
    if (!obl || obl.isPaid) return;

    const now = new Date().toISOString();
    const tx: Transaction = {
      id: generateId('tx'),
      type: 'expense',
      amount: obl.amount,
      categoryId: obl.categoryId || 'cat_other_out',
      accountId,
      date: todayISO(),
      note: `Obligation paid: ${obl.name}`,
      createdAt: now,
      updatedAt: now,
    };
    await db.transactions.add(tx);

    const acc = await db.accounts.get(accountId);
    if (acc) {
      await db.accounts.update(accountId, {
        balance: acc.balance - obl.amount,
        updatedAt: now,
      });
    }

    await db.obligations.update(obligationId, {
      isPaid: true,
      accountId,
      paidTransactionId: tx.id,
    });
  });
}

export async function deleteObligation(id: string): Promise<void> {
  await db.obligations.delete(id);
}

export async function saveRecurringRule(
  rule: Omit<RecurringRule, 'id' | 'createdAt'> & { id?: string }
): Promise<RecurringRule> {
  const existing = rule.id ? await db.recurringRules.get(rule.id) : undefined;
  const item: RecurringRule = {
    ...rule,
    id: rule.id ?? generateId('rec'),
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  await db.recurringRules.put(item);
  return item;
}

export async function deleteRecurringRule(id: string): Promise<void> {
  await db.recurringRules.delete(id);
}

function advanceDate(isoDate: string, frequency: RecurringRule['frequency']): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (frequency === 'daily') dt.setDate(dt.getDate() + 1);
  else if (frequency === 'weekly') dt.setDate(dt.getDate() + 7);
  else if (frequency === 'monthly') dt.setMonth(dt.getMonth() + 1);
  else if (frequency === 'yearly') dt.setFullYear(dt.getFullYear() + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export async function processDueRecurringRules(): Promise<number> {
  const today = todayISO();
  const activeRules = await db.recurringRules.filter((r) => r.isActive && r.nextRunDate <= today).toArray();
  let createdCount = 0;

  for (const rule of activeRules) {
    let nextDate = rule.nextRunDate;
    let safety = 0;
    while (nextDate <= today && safety < 12) {
      await addTransaction({
        type: rule.type,
        amount: rule.amount,
        categoryId: rule.categoryId,
        accountId: rule.accountId,
        date: nextDate,
        note: rule.note || 'Recurring transaction',
        isRecurring: true,
        recurringRuleId: rule.id,
      });
      nextDate = advanceDate(nextDate, rule.frequency);
      createdCount += 1;
      safety += 1;
    }
    await db.recurringRules.update(rule.id, { nextRunDate: nextDate });
  }

  return createdCount;
}

export async function updateAppSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const row = await db.settings.get('appSettings');
  const current = (row?.value as AppSettings | undefined) ?? DEFAULT_SETTINGS;
  const next: AppSettings = { ...current, ...partial };
  await db.settings.put({ key: 'appSettings', value: next });
  return next;
}

export async function saveAIRecommendation(
  rec: Omit<AIRecommendation, 'id' | 'generatedAt'>
): Promise<AIRecommendation> {
  const item: AIRecommendation = {
    ...rec,
    id: generateId('ai'),
    generatedAt: new Date().toISOString(),
  };
  await db.aiRecommendations.add(item);
  return item;
}

export async function logBackup(entry: Omit<BackupLogEntry, 'id' | 'date'>): Promise<void> {
  await db.backupLog.add({
    ...entry,
    id: generateId('bkp'),
    date: new Date().toISOString(),
  });
}

export async function clearAllFinancialData(): Promise<void> {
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
      db.backupLog,
    ],
    async () => {
      await db.transactions.clear();
      await db.budgets.clear();
      await db.savingsGoals.clear();
      await db.obligations.clear();
      await db.recurringRules.clear();
      await db.aiRecommendations.clear();
      await db.monthlyReports.clear();
      await db.backupLog.clear();
      await db.accounts.clear();
      await db.categories.clear();

      await db.categories.bulkAdd(DEFAULT_CATEGORIES);
      await db.accounts.bulkAdd(DEFAULT_ACCOUNTS);
    }
  );
}

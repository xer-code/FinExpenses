import type { Account, Budget, Category, SavingsGoal, Transaction } from '../types/finance';
import { getMonthKey, getPreviousMonthKey } from '../utils/format';

export interface MonthlySummary {
  monthKey: string;
  openingBalance: number;
  totalIncome: number;
  totalExpenses: number;
  netCashFlow: number;
  closingBalance: number;
  savingsRate: number;
  essentialExpenses: number;
  nonEssentialExpenses: number;
  incomeByCategory: { categoryId: string; name: string; amount: number; color: string }[];
  expenseByCategory: { categoryId: string; name: string; amount: number; color: string; isEssential: boolean }[];
}

export function computeMonthlySummary(
  transactions: Transaction[],
  categories: Category[],
  accounts: Account[],
  monthKey: string
): MonthlySummary {
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const currentTotalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);

  // Transactions strictly after the target month end (used to back-calculate closing balance)
  const afterMonthTxs = transactions.filter((t) => getMonthKey(t.date) > monthKey);
  const netAfter = afterMonthTxs.reduce((sum, t) => {
    if (t.type === 'income') return sum + t.amount;
    if (t.type === 'expense') return sum - t.amount;
    return sum; // transfer does not change total net worth
  }, 0);

  const closingBalance = currentTotalBalance - netAfter;

  const monthTxs = transactions.filter((t) => getMonthKey(t.date) === monthKey);

  let totalIncome = 0;
  let totalExpenses = 0;
  let essentialExpenses = 0;
  let nonEssentialExpenses = 0;

  const incomeMap = new Map<string, number>();
  const expenseMap = new Map<string, number>();

  for (const tx of monthTxs) {
    if (tx.type === 'transfer') continue; // Critical: transfers are NEVER income or expense

    if (tx.type === 'income') {
      totalIncome += tx.amount;
      incomeMap.set(tx.categoryId, (incomeMap.get(tx.categoryId) ?? 0) + tx.amount);
    } else if (tx.type === 'expense') {
      totalExpenses += tx.amount;
      expenseMap.set(tx.categoryId, (expenseMap.get(tx.categoryId) ?? 0) + tx.amount);
      const cat = catMap.get(tx.categoryId);
      if (cat?.isEssential) {
        essentialExpenses += tx.amount;
      } else {
        nonEssentialExpenses += tx.amount;
      }
    }
  }

  const netCashFlow = totalIncome - totalExpenses;
  const openingBalance = closingBalance - netCashFlow;
  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;

  const incomeByCategory = Array.from(incomeMap.entries())
    .map(([categoryId, amount]) => {
      const cat = catMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? 'Other Income',
        amount,
        color: cat?.color ?? '#10b981',
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const expenseByCategory = Array.from(expenseMap.entries())
    .map(([categoryId, amount]) => {
      const cat = catMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? 'Other Expense',
        amount,
        color: cat?.color ?? '#64748b',
        isEssential: Boolean(cat?.isEssential),
      };
    })
    .sort((a, b) => b.amount - a.amount);

  return {
    monthKey,
    openingBalance,
    totalIncome,
    totalExpenses,
    netCashFlow,
    closingBalance,
    savingsRate,
    essentialExpenses,
    nonEssentialExpenses,
    incomeByCategory,
    expenseByCategory,
  };
}

export function computeBudgetPerformance(
  budgets: Budget[],
  transactions: Transaction[],
  categories: Category[],
  monthKey: string
) {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const monthExpenses = transactions.filter(
    (t) => t.type === 'expense' && getMonthKey(t.date) === monthKey
  );

  return budgets.map((b) => {
    const spent =
      b.categoryId === 'all'
        ? monthExpenses.reduce((s, t) => s + t.amount, 0)
        : monthExpenses
            .filter((t) => t.categoryId === b.categoryId)
            .reduce((s, t) => s + t.amount, 0);

    const cat = catMap.get(b.categoryId);
    const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0;

    return {
      budget: b,
      categoryName: b.categoryId === 'all' ? 'Overall Monthly Budget' : cat?.name ?? 'Category',
      color: cat?.color ?? '#3b82f6',
      spent,
      remaining: b.amount - spent,
      percentage: pct,
      isOver: spent > b.amount,
    };
  });
}

export function computeMultiMonthTrend(
  transactions: Transaction[],
  months = 6,
  referenceMonthKey = getMonthKey()
) {
  const keys: string[] = [];
  let cur = referenceMonthKey;
  for (let i = 0; i < months; i++) {
    keys.unshift(cur);
    cur = getPreviousMonthKey(cur);
  }

  return keys.map((mk) => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (tx.type === 'transfer') continue;
      if (getMonthKey(tx.date) !== mk) continue;
      if (tx.type === 'income') income += tx.amount;
      else if (tx.type === 'expense') expense += tx.amount;
    }
    const [y, m] = mk.split('-').map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    return {
      monthKey: mk,
      label,
      income,
      expense,
      net: income - expense,
    };
  });
}

export function generateLocalInsights(
  summary: MonthlySummary,
  prevSummary: MonthlySummary,
  budgetPerf: ReturnType<typeof computeBudgetPerformance>,
  goals: SavingsGoal[],
  currencySymbol = '₦'
): string[] {
  const insights: string[] = [];

  if (summary.expenseByCategory.length > 0) {
    const top = summary.expenseByCategory[0];
    const share = summary.totalExpenses > 0 ? ((top.amount / summary.totalExpenses) * 100).toFixed(0) : '0';
    insights.push(
      `Your highest spending category this month is "${top.name}" at ${currencySymbol}${top.amount.toLocaleString()} (${share}% of total expenses).`
    );
  }

  if (prevSummary.totalExpenses > 0) {
    const diffPct = ((summary.totalExpenses - prevSummary.totalExpenses) / prevSummary.totalExpenses) * 100;
    const dir = diffPct >= 0 ? 'higher' : 'lower';
    insights.push(
      `Total spending is ${Math.abs(diffPct).toFixed(1)}% ${dir} than last month (${currencySymbol}${prevSummary.totalExpenses.toLocaleString()}).`
    );
  }

  const overBudgets = budgetPerf.filter((b) => b.isOver);
  if (overBudgets.length > 0) {
    insights.push(
      `Warning: ${overBudgets.length} budget(s) exceeded — ${overBudgets.map((b) => b.categoryName).join(', ')}.`
    );
  } else if (budgetPerf.length > 0) {
    insights.push('All active budgets are currently within their limits.');
  }

  if (summary.totalIncome > 0) {
    insights.push(
      `Your current savings rate is ${summary.savingsRate.toFixed(1)}% (${summary.netCashFlow >= 0 ? 'positive' : 'negative'} net cash flow).`
    );
  }

  if (goals.length > 0) {
    const activeGoals = goals.filter((g) => g.currentAmount < g.targetAmount);
    if (activeGoals.length > 0) {
      const totalRemaining = activeGoals.reduce((s, g) => s + (g.targetAmount - g.currentAmount), 0);
      insights.push(
        `You have ${activeGoals.length} active savings goal(s) with ${currencySymbol}${totalRemaining.toLocaleString()} remaining to reach your targets.`
      );
    }
  }

  if (insights.length === 0) {
    insights.push('Add income and expense records to unlock personalized offline financial insights.');
  }

  return insights;
}

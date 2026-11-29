import { useState } from 'react';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import { useAppSettings, useBudgets, useCategories, useTransactions } from '../db/hooks';
import { deleteBudget, saveBudget } from '../db/operations';
import { computeBudgetPerformance } from '../services/analyticsService';
import { useUIStore } from '../store/uiStore';
import { formatCurrency, getMonthKey, todayISO } from '../utils/format';

export function BudgetsPage() {
  const budgets = useBudgets();
  const categories = useCategories();
  const transactions = useTransactions();
  const settings = useAppSettings();
  const addToast = useUIStore((s) => s.addToast);

  const [categoryId, setCategoryId] = useState('all');
  const [amount, setAmount] = useState('');
  const [period, setPeriod] = useState<'monthly' | 'weekly'>('monthly');

  const sym = settings.currencySymbol;
  const monthKey = getMonthKey();
  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const budgetPerf = computeBudgetPerformance(budgets, transactions, categories, monthKey);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!num || num <= 0) return;
    await saveBudget({
      categoryId,
      amount: num,
      period,
      startDate: todayISO(),
    });
    setAmount('');
    addToast({ title: 'Budget saved', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Budgets</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Set spending limits and monitor real-time utilization offline
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          >
            <option value="all">Overall Monthly Budget</option>
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">
            Limit Amount ({sym})
          </label>
          <input
            type="number"
            min="1"
            step="0.01"
            placeholder="50000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Period</label>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as 'monthly' | 'weekly')}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          >
            <option value="monthly">Monthly</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
        >
          <Plus className="w-4 h-4" />
          Add Budget
        </button>
      </form>

      {budgetPerf.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-400">
          No budgets configured yet. Create one above to track spending limits.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgetPerf.map((b) => (
            <div
              key={b.budget.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-bold">{b.categoryName}</h3>
                  <p className="text-xs text-slate-500 capitalize">{b.budget.period} limit</p>
                </div>
                <button
                  onClick={() => deleteBudget(b.budget.id)}
                  className="text-slate-400 hover:text-rose-500 p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex justify-between text-xs">
                <span>
                  Spent: <strong>{formatCurrency(b.spent, sym)}</strong>
                </span>
                <span>
                  Limit: <strong>{formatCurrency(b.budget.amount, sym)}</strong>
                </span>
              </div>

              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    b.isOver ? 'bg-rose-500' : b.percentage > 80 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, b.percentage)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className={b.isOver ? 'text-rose-500 font-semibold flex items-center gap-1' : 'text-slate-500'}>
                  {b.isOver && <AlertCircle className="w-3.5 h-3.5" />}
                  {b.isOver
                    ? `Over by ${formatCurrency(Math.abs(b.remaining), sym)}`
                    : `${formatCurrency(b.remaining, sym)} remaining`}
                </span>
                <span className="font-semibold">{b.percentage.toFixed(1)}%</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

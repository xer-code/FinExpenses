import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  useAccounts,
  useAppSettings,
  useBudgets,
  useCategories,
  useSavingsGoals,
  useTransactions,
} from '../db/hooks';
import {
  computeBudgetPerformance,
  computeMonthlySummary,
  computeMultiMonthTrend,
  generateLocalInsights,
} from '../services/analyticsService';
import { formatCurrency, formatMonthLabel, getMonthKey, getPreviousMonthKey } from '../utils/format';

export function AnalyticsPage() {
  const transactions = useTransactions();
  const categories = useCategories();
  const accounts = useAccounts();
  const budgets = useBudgets();
  const goals = useSavingsGoals();
  const settings = useAppSettings();

  const [monthKey, setMonthKey] = useState(getMonthKey());
  const sym = settings.currencySymbol;

  const summary = computeMonthlySummary(transactions, categories, accounts, monthKey);
  const prevSummary = computeMonthlySummary(
    transactions,
    categories,
    accounts,
    getPreviousMonthKey(monthKey)
  );
  const trend = computeMultiMonthTrend(transactions, 6, monthKey);
  const budgetPerf = computeBudgetPerformance(budgets, transactions, categories, monthKey);
  const insights = generateLocalInsights(summary, prevSummary, budgetPerf, goals, sym);

  const essentialData = [
    { name: 'Essential', value: summary.essentialExpenses, color: '#3b82f6' },
    { name: 'Non-Essential', value: summary.nonEssentialExpenses, color: '#f97316' },
  ].filter((d) => d.value > 0);

  const budgetChartData = budgetPerf.map((b) => ({
    name: b.categoryName,
    Budget: b.budget.amount,
    Spent: b.spent,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Local Financial Analytics</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            100% calculated offline from your IndexedDB records
          </p>
        </div>
        <input
          type="month"
          value={monthKey}
          onChange={(e) => setMonthKey(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
        />
      </div>

      {/* Offline Insights */}
      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 p-5">
        <h2 className="text-sm font-bold text-emerald-900 dark:text-emerald-300 mb-2">
          Offline Insights for {formatMonthLabel(monthKey)}
        </h2>
        <ul className="space-y-1.5 text-xs text-emerald-900 dark:text-emerald-200">
          {insights.map((ins, idx) => (
            <li key={idx}>• {ins}</li>
          ))}
        </ul>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Monthly Income</p>
          <p className="text-lg font-bold text-emerald-600 mt-1">
            {formatCurrency(summary.totalIncome, sym)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Monthly Expenses</p>
          <p className="text-lg font-bold text-rose-600 mt-1">
            {formatCurrency(summary.totalExpenses, sym)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Avg. Daily Spend</p>
          <p className="text-lg font-bold mt-1">
            {formatCurrency(summary.totalExpenses / 30, sym)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Savings Rate</p>
          <p className="text-lg font-bold text-blue-600 mt-1">{summary.savingsRate.toFixed(1)}%</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Income vs Expenses 6M */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold mb-4">Income vs. Expenses (6 Months)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: unknown) => formatCurrency(Number(v), sym)} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Net Cash Flow Trend */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold mb-4">Net Cash Flow Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: unknown) => formatCurrency(Number(v), sym)} />
                <Line
                  type="monotone"
                  dataKey="net"
                  name="Net Cash Flow"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense Breakdown Donut */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold mb-4">Expense Breakdown by Category</h2>
          {summary.expenseByCategory.length === 0 ? (
            <p className="text-xs text-slate-400 py-16 text-center">No expenses for this month.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.expenseByCategory}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={2}
                  >
                    {summary.expenseByCategory.map((entry) => (
                      <Cell key={entry.categoryId} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: unknown) => formatCurrency(Number(v), sym)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Essential vs Non-Essential OR Budget vs Actual */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold mb-4">
            {budgetChartData.length > 0
              ? 'Budget vs. Actual Spending'
              : 'Essential vs. Non-Essential Spending'}
          </h2>
          {budgetChartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={budgetChartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => formatCurrency(Number(v), sym)} />
                  <Legend />
                  <Bar dataKey="Budget" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Spent" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : essentialData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={essentialData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={85}
                  >
                    {essentialData.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: unknown) => formatCurrency(Number(v), sym)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-16 text-center">No spending data yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

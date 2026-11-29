import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  DatabaseBackup,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  useAccounts,
  useAppSettings,
  useBackupLogs,
  useBudgets,
  useCategories,
  useObligations,
  useSavingsGoals,
  useTransactions,
} from '../db/hooks';
import { saveAccount } from '../db/operations';
import {
  computeBudgetPerformance,
  computeMonthlySummary,
  computeMultiMonthTrend,
} from '../services/analyticsService';
import { useUIStore } from '../store/uiStore';
import type { AccountType } from '../types/finance';
import { formatCurrency, formatDate, formatMonthLabel, getMonthKey } from '../utils/format';

export function DashboardPage() {
  const accounts = useAccounts();
  const transactions = useTransactions();
  const categories = useCategories();
  const budgets = useBudgets();
  const goals = useSavingsGoals();
  const obligations = useObligations();
  const backupLogs = useBackupLogs();
  const settings = useAppSettings();

  const openTxModal = useUIStore((s) => s.openTransactionModal);
  const addToast = useUIStore((s) => s.addToast);

  const [showAddAccount, setShowAddAccount] = useState(false);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('bank');
  const [accBalance, setAccBalance] = useState('0');

  const monthKey = getMonthKey();
  const sym = settings.currencySymbol;
  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const summary = computeMonthlySummary(transactions, categories, accounts, monthKey);
  const trend = computeMultiMonthTrend(transactions, 6, monthKey);
  const budgetPerf = computeBudgetPerformance(budgets, transactions, categories, monthKey);

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const accMap = new Map(accounts.map((a) => [a.id, a]));

  const recentTxs = transactions.slice(0, 8);
  const unpaidObligations = obligations.filter((o) => !o.isPaid).slice(0, 4);

  // Backup reminder check
  const lastBackup = backupLogs.find((b) => b.type === 'full_json');
  const daysSinceBackup = lastBackup
    ? Math.floor((Date.now() - new Date(lastBackup.date).getTime()) / (1000 * 60 * 60 * 24))
    : null;
  const needsBackupReminder =
    transactions.length > 0 &&
    (daysSinceBackup === null || daysSinceBackup >= settings.backupReminderDays);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    await saveAccount({
      name: accName.trim(),
      type: accType,
      balance: Number(accBalance) || 0,
      currency: settings.currency,
    });
    setAccName('');
    setAccBalance('0');
    setShowAddAccount(false);
    addToast({ title: 'Account added', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financial Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Overview for {formatMonthLabel(monthKey)} • Stored locally on your device
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => openTxModal({ defaultType: 'income' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <ArrowDownLeft className="w-4 h-4" />
            Record Income
          </button>
          <button
            onClick={() => openTxModal({ defaultType: 'expense' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <ArrowUpRight className="w-4 h-4" />
            Record Expense
          </button>
        </div>
      </div>

      {/* Backup Reminder Banner */}
      {needsBackupReminder && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {lastBackup
                ? `It has been ${daysSinceBackup} days since your last JSON backup.`
                : 'You have not created a local backup yet. Export a JSON backup to protect your records.'}
            </span>
          </div>
          <Link
            to="/backup"
            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-white font-semibold hover:bg-amber-700 shrink-0"
          >
            <DatabaseBackup className="w-3.5 h-3.5" />
            Back Up Now
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Balance</span>
            <Wallet className="w-4 h-4 text-blue-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">{formatCurrency(totalBalance, sym)}</p>
          <p className="mt-1 text-xs text-slate-500">{accounts.length} active account(s)</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Monthly Income</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatCurrency(summary.totalIncome, sym)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Excludes account transfers</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Monthly Expenses</span>
            <ArrowUpRight className="w-4 h-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {formatCurrency(summary.totalExpenses, sym)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Essential: {formatCurrency(summary.essentialExpenses, sym, { compact: true })}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Net Cash Flow</span>
            <TrendingUp className="w-4 h-4 text-indigo-500" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              summary.netCashFlow >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(summary.netCashFlow, sym, { showSign: true })}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Savings rate: {summary.savingsRate.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Accounts Strip + Add Account */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold">Accounts</h2>
          <button
            onClick={() => setShowAddAccount((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Account
          </button>
        </div>

        {showAddAccount && (
          <form
            onSubmit={handleAddAccount}
            className="mb-4 grid grid-cols-1 sm:grid-cols-4 gap-2 rounded-xl bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200 dark:border-slate-800"
          >
            <input
              type="text"
              placeholder="Account name (e.g. GTBank)"
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              required
            />
            <select
              value={accType}
              onChange={(e) => setAccType(e.target.value as AccountType)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
            >
              <option value="bank">Bank Account</option>
              <option value="cash">Cash Wallet</option>
              <option value="mobile">Mobile Money</option>
              <option value="savings">Savings Account</option>
            </select>
            <input
              type="number"
              step="0.01"
              placeholder="Opening balance"
              value={accBalance}
              onChange={(e) => setAccBalance(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Save Account
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {acc.name}
                </span>
                <span className="text-[10px] uppercase tracking-wider rounded bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 text-slate-600 dark:text-slate-400">
                  {acc.type}
                </span>
              </div>
              <p className="mt-2 text-lg font-bold">{formatCurrency(acc.balance, sym)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Main Grid: Chart + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Income vs. Expenses (6 Months)</h2>
            <Link to="/analytics" className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
              Full Analytics
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value: unknown) => formatCurrency(Number(value), sym)}
                />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Recent Transactions</h2>
            <Link to="/transactions" className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
              View All
            </Link>
          </div>
          {recentTxs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-xs text-slate-400">
              <p>No transactions recorded yet.</p>
              <button
                onClick={() => openTxModal({ defaultType: 'expense' })}
                className="mt-2 text-blue-600 dark:text-blue-400 font-semibold hover:underline"
              >
                Add your first transaction
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTxs.map((tx) => {
                const cat = catMap.get(tx.categoryId);
                const acc = accMap.get(tx.accountId);
                return (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">
                        {tx.type === 'transfer' ? 'Account Transfer' : cat?.name ?? 'Transaction'}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {formatDate(tx.date, settings.dateFormat)} • {acc?.name ?? 'Account'}
                        {tx.note ? ` • ${tx.note}` : ''}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold shrink-0 ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : tx.type === 'expense'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                      {formatCurrency(tx.amount, sym)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Budgets, Savings, Obligations */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Budget Utilization</h2>
            <Link to="/budgets" className="text-xs text-blue-600 hover:underline">
              Manage
            </Link>
          </div>
          {budgetPerf.length === 0 ? (
            <p className="text-xs text-slate-400">No budgets set yet.</p>
          ) : (
            <div className="space-y-3">
              {budgetPerf.slice(0, 4).map((b) => (
                <div key={b.budget.id}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium truncate">{b.categoryName}</span>
                    <span className={b.isOver ? 'text-rose-500 font-semibold' : 'text-slate-500'}>
                      {b.percentage.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${b.isOver ? 'bg-rose-500' : 'bg-blue-600'}`}
                      style={{ width: `${Math.min(100, b.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Savings Goals</h2>
            <Link to="/savings" className="text-xs text-blue-600 hover:underline">
              Manage
            </Link>
          </div>
          {goals.length === 0 ? (
            <p className="text-xs text-slate-400">No savings goals yet.</p>
          ) : (
            <div className="space-y-3">
              {goals.slice(0, 4).map((g) => {
                const pct = g.targetAmount > 0 ? (g.currentAmount / g.targetAmount) * 100 : 0;
                return (
                  <div key={g.id}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium truncate">{g.name}</span>
                      <span className="text-slate-500">{pct.toFixed(0)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Upcoming Obligations</h2>
            <Link to="/obligations" className="text-xs text-blue-600 hover:underline">
              Manage
            </Link>
          </div>
          {unpaidObligations.length === 0 ? (
            <p className="text-xs text-slate-400">No unpaid obligations.</p>
          ) : (
            <div className="space-y-2.5">
              {unpaidObligations.map((o) => (
                <div key={o.id} className="flex items-center justify-between text-xs">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{o.name}</p>
                    <p className="text-[11px] text-slate-400">
                      Due {formatDate(o.dueDate, settings.dateFormat)}
                    </p>
                  </div>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {formatCurrency(o.amount, sym)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

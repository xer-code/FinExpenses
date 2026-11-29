import { useMemo, useState } from 'react';
import { Edit2, Pause, Play, Plus, Repeat, Search, Trash2 } from 'lucide-react';
import {
  useAccounts,
  useAppSettings,
  useCategories,
  useRecurringRules,
  useTransactions,
} from '../db/hooks';
import { deleteRecurringRule, deleteTransaction, saveRecurringRule } from '../db/operations';
import { useUIStore } from '../store/uiStore';
import { formatCurrency, formatDate } from '../utils/format';

export function TransactionsPage() {
  const transactions = useTransactions();
  const categories = useCategories();
  const accounts = useAccounts();
  const recurringRules = useRecurringRules();
  const settings = useAppSettings();

  const openTxModal = useUIStore((s) => s.openTransactionModal);
  const addToast = useUIStore((s) => s.addToast);

  const [tab, setTab] = useState<'all' | 'recurring'>('all');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense' | 'transfer'>('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const sym = settings.currencySymbol;

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (accountFilter !== 'all' && tx.accountId !== accountFilter && tx.targetAccountId !== accountFilter)
        return false;
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const catName = catMap.get(tx.categoryId)?.name.toLowerCase() ?? '';
        const note = tx.note?.toLowerCase() ?? '';
        if (!catName.includes(q) && !note.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, accountFilter, categoryFilter, search, catMap]);

  const handleDelete = async (id: string) => {
    await deleteTransaction(id);
    addToast({ title: 'Transaction deleted & balance updated', variant: 'default' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Income, expenses, transfers, and recurring schedules
          </p>
        </div>
        <button
          onClick={() => openTxModal({ defaultType: 'expense' })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="w-4 h-4" />
          New Transaction
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setTab('all')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'all'
              ? 'bg-slate-900 text-white dark:bg-blue-600'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Transaction History ({transactions.length})
        </button>
        <button
          onClick={() => setTab('recurring')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'recurring'
              ? 'bg-slate-900 text-white dark:bg-blue-600'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Repeat className="w-3.5 h-3.5" />
          Recurring Rules ({recurringRules.length})
        </button>
      </div>

      {tab === 'all' ? (
        <>
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search note or category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as 'all' | 'income' | 'expense' | 'transfer')
              }
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            >
              <option value="all">All Types</option>
              <option value="income">Income Only</option>
              <option value="expense">Expenses Only</option>
              <option value="transfer">Transfers Only</option>
            </select>
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            >
              <option value="all">All Accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                No transactions match your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Category / Type</th>
                      <th className="px-4 py-3 font-semibold">Account</th>
                      <th className="px-4 py-3 font-semibold">Note</th>
                      <th className="px-4 py-3 font-semibold text-right">Amount</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filtered.map((tx) => {
                      const cat = catMap.get(tx.categoryId);
                      const acc = accMap.get(tx.accountId);
                      const targetAcc = tx.targetAccountId
                        ? accMap.get(tx.targetAccountId)
                        : undefined;
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                            {formatDate(tx.date, settings.dateFormat)}
                          </td>
                          <td className="px-4 py-3 font-medium">
                            {tx.type === 'transfer'
                              ? 'Account Transfer'
                              : cat?.name ?? 'Uncategorized'}
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {acc?.name ?? 'Account'}
                            {targetAcc ? ` → ${targetAcc.name}` : ''}
                          </td>
                          <td className="px-4 py-3 text-slate-500 max-w-xs truncate">
                            {tx.note || '-'}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-bold whitespace-nowrap ${
                              tx.type === 'income'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : tx.type === 'expense'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                            {formatCurrency(tx.amount, sym)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              onClick={() => openTxModal({ tx })}
                              className="p-1 text-slate-400 hover:text-blue-600 mr-1"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(tx.id)}
                              className="p-1 text-slate-400 hover:text-rose-600"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          {recurringRules.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">
              No recurring rules configured. Check "Repeat this transaction" when adding a
              transaction.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recurringRules.map((r) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold">
                      {catMap.get(r.categoryId)?.name ?? 'Category'} •{' '}
                      <span className="capitalize">{r.frequency}</span>
                    </p>
                    <p className="text-xs text-slate-400">
                      Next run: {formatDate(r.nextRunDate, settings.dateFormat)} •{' '}
                      {accMap.get(r.accountId)?.name} • {r.note}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold">{formatCurrency(r.amount, sym)}</span>
                    <button
                      onClick={() => saveRecurringRule({ ...r, isActive: !r.isActive })}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-xs"
                      title={r.isActive ? 'Pause' : 'Resume'}
                    >
                      {r.isActive ? (
                        <Pause className="w-3.5 h-3.5 text-amber-500" />
                      ) : (
                        <Play className="w-3.5 h-3.5 text-emerald-500" />
                      )}
                    </button>
                    <button
                      onClick={() => deleteRecurringRule(r.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

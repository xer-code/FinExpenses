import { useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useAccounts, useAppSettings, useCategories, useObligations } from '../db/hooks';
import { deleteObligation, markObligationPaid, saveObligation } from '../db/operations';
import { useUIStore } from '../store/uiStore';
import type { FinancialObligation } from '../types/finance';
import { formatCurrency, formatDate, todayISO } from '../utils/format';

export function ObligationsPage() {
  const obligations = useObligations();
  const categories = useCategories();
  const accounts = useAccounts();
  const settings = useAppSettings();
  const addToast = useUIStore((s) => s.addToast);

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(todayISO());
  const [frequency, setFrequency] = useState<FinancialObligation['frequency']>('monthly');
  const [categoryId, setCategoryId] = useState('cat_utilities');
  const [payAccountMap, setPayAccountMap] = useState<Record<string, string>>({});

  const sym = settings.currencySymbol;
  const expenseCats = categories.filter((c) => c.type === 'expense');
  const today = todayISO();

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!name.trim() || !num || num <= 0) return;
    await saveObligation({
      name: name.trim(),
      amount: num,
      dueDate,
      frequency,
      isPaid: false,
      categoryId,
    });
    setName('');
    setAmount('');
    addToast({ title: 'Obligation added', variant: 'success' });
  };

  const handlePay = async (id: string) => {
    const accId = payAccountMap[id] || accounts[0]?.id;
    if (!accId) return;
    await markObligationPaid(id, accId);
    addToast({ title: 'Marked as paid & expense recorded', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Financial Obligations</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track bills, rent, debts, and subscriptions
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Obligation Name</label>
          <input
            type="text"
            placeholder="e.g. Internet Bill"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Amount ({sym})</label>
          <input
            type="number"
            min="1"
            step="0.01"
            placeholder="15000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Due Date</label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          >
            {expenseCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <select
            value={frequency}
            onChange={(e) => setFrequency(e.target.value as FinancialObligation['frequency'])}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm"
          >
            <option value="once">Once</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
          <button
            type="submit"
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 dark:bg-blue-600 px-3 py-2 text-sm font-semibold text-white"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {obligations.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No financial obligations recorded.
          </div>
        ) : (
          obligations.map((o) => {
            const isOverdue = !o.isPaid && o.dueDate < today;
            return (
              <div
                key={o.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <CalendarClock
                    className={`w-5 h-5 shrink-0 ${
                      o.isPaid
                        ? 'text-emerald-500'
                        : isOverdue
                          ? 'text-rose-500'
                          : 'text-amber-500'
                    }`}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-semibold ${o.isPaid ? 'line-through text-slate-400' : ''}`}>
                        {o.name}
                      </span>
                      {isOverdue && (
                        <span className="rounded bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 px-1.5 py-0.5 text-[10px] font-bold">
                          OVERDUE
                        </span>
                      )}
                      {o.isPaid && (
                        <span className="rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-bold">
                          PAID
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      Due: {formatDate(o.dueDate, settings.dateFormat)} • {o.frequency}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold mr-2">{formatCurrency(o.amount, sym)}</span>
                  {!o.isPaid && (
                    <>
                      <select
                        value={payAccountMap[o.id] ?? accounts[0]?.id ?? ''}
                        onChange={(e) =>
                          setPayAccountMap((prev) => ({ ...prev, [o.id]: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs"
                      >
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => handlePay(o.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Paid
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => deleteObligation(o.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

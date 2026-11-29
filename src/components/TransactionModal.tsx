import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAccounts, useAppSettings, useCategories } from '../db/hooks';
import { addTransaction, saveRecurringRule, updateTransaction } from '../db/operations';
import { useUIStore } from '../store/uiStore';
import type { RecurringRule, TransactionType } from '../types/finance';
import { todayISO } from '../utils/format';

export function TransactionModal() {
  const isOpen = useUIStore((s) => s.isTransactionModalOpen);
  const editingTx = useUIStore((s) => s.editingTransaction);
  const defaultType = useUIStore((s) => s.defaultTxType);
  const closeModal = useUIStore((s) => s.closeTransactionModal);
  const addToast = useUIStore((s) => s.addToast);

  const accounts = useAccounts();
  const categories = useCategories();
  const settings = useAppSettings();

  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [makeRecurring, setMakeRecurring] = useState(false);
  const [frequency, setFrequency] = useState<RecurringRule['frequency']>('monthly');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredCategories = categories.filter(
    (c) => c.type === (type === 'income' ? 'income' : 'expense')
  );

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingTx) {
      setType(editingTx.type);
      setAmount(String(editingTx.amount));
      setAccountId(editingTx.accountId);
      setTargetAccountId(editingTx.targetAccountId ?? '');
      setCategoryId(editingTx.categoryId);
      setDate(editingTx.date);
      setNote(editingTx.note);
      setMakeRecurring(false);
    } else {
      setType(defaultType);
      setAmount('');
      setAccountId(accounts[0]?.id ?? '');
      setTargetAccountId(accounts[1]?.id ?? accounts[0]?.id ?? '');
      const firstCat = categories.find(
        (c) => c.type === (defaultType === 'income' ? 'income' : 'expense')
      );
      setCategoryId(firstCat?.id ?? '');
      setDate(todayISO());
      setNote('');
      setMakeRecurring(false);
    }
  }, [isOpen, editingTx, defaultType, accounts, categories]);

  useEffect(() => {
    if (!isOpen || editingTx || type === 'transfer') return;
    const valid = filteredCategories.some((c) => c.id === categoryId);
    if (!valid && filteredCategories[0]) {
      setCategoryId(filteredCategories[0].id);
    }
  }, [type, isOpen, editingTx, filteredCategories, categoryId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError('Please enter an amount greater than 0.');
      return;
    }
    if (!accountId) {
      setError('Please select an account.');
      return;
    }
    if (type === 'transfer') {
      if (!targetAccountId || targetAccountId === accountId) {
        setError('Please select a different destination account for the transfer.');
        return;
      }
    } else if (!categoryId) {
      setError('Please select a category.');
      return;
    }

    setSaving(true);
    try {
      if (editingTx) {
        await updateTransaction(editingTx.id, {
          type,
          amount: numAmount,
          accountId,
          targetAccountId: type === 'transfer' ? targetAccountId : undefined,
          categoryId: type === 'transfer' ? 'transfer' : categoryId,
          date,
          note: note.trim(),
        });
        addToast({ title: 'Transaction updated', variant: 'success' });
      } else {
        await addTransaction({
          type,
          amount: numAmount,
          accountId,
          targetAccountId: type === 'transfer' ? targetAccountId : undefined,
          categoryId: type === 'transfer' ? 'transfer' : categoryId,
          date,
          note: note.trim(),
          isRecurring: makeRecurring && type !== 'transfer',
        });

        if (makeRecurring && type !== 'transfer') {
          const dt = new Date(date);
          if (frequency === 'daily') dt.setDate(dt.getDate() + 1);
          else if (frequency === 'weekly') dt.setDate(dt.getDate() + 7);
          else if (frequency === 'monthly') dt.setMonth(dt.getMonth() + 1);
          else if (frequency === 'yearly') dt.setFullYear(dt.getFullYear() + 1);
          const nextRun = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

          await saveRecurringRule({
            type,
            amount: numAmount,
            categoryId,
            accountId,
            note: note.trim() || 'Recurring transaction',
            frequency,
            nextRunDate: nextRun,
            isActive: true,
          });
        }
        addToast({ title: 'Transaction recorded locally', variant: 'success' });
      }
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {editingTx ? 'Edit Transaction' : 'Record Transaction'}
          </h2>
          <button
            onClick={closeModal}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`rounded-lg py-2 text-xs font-semibold capitalize transition ${
                  type === t
                    ? t === 'income'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : t === 'expense'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Amount ({settings.currencySymbol})
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-lg font-semibold text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {type === 'transfer' ? 'From Account' : 'Account'}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            {type === 'transfer' ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  To Account
                </label>
                <select
                  value={targetAccountId}
                  onChange={(e) => setTargetAccountId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {filteredCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {type === 'transfer' && (
            <p className="text-xs text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 rounded-lg px-3 py-2">
              Transfers move funds between your accounts and are not counted as income or expenses.
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Note
              </label>
              <input
                type="text"
                placeholder="Optional description"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {!editingTx && type !== 'transfer' && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={makeRecurring}
                  onChange={(e) => setMakeRecurring(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Repeat this transaction
              </label>
              {makeRecurring && (
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as RecurringRule['frequency'])}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-slate-900 dark:bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingTx ? 'Save Changes' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

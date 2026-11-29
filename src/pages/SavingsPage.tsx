import { useState } from 'react';
import { PiggyBank, Plus, Trash2 } from 'lucide-react';
import { useAccounts, useAppSettings, useSavingsGoals } from '../db/hooks';
import { contributeToSavingsGoal, deleteSavingsGoal, saveSavingsGoal } from '../db/operations';
import { useUIStore } from '../store/uiStore';
import { formatCurrency, formatDate, todayISO } from '../utils/format';

export function SavingsPage() {
  const goals = useSavingsGoals();
  const accounts = useAccounts();
  const settings = useAppSettings();
  const addToast = useUIStore((s) => s.addToast);

  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [deadline, setDeadline] = useState(todayISO());
  const [contribAmounts, setContribAmounts] = useState<Record<string, string>>({});
  const [contribAccounts, setContribAccounts] = useState<Record<string, string>>({});

  const sym = settings.currencySymbol;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(target);
    if (!name.trim() || !num || num <= 0) return;
    await saveSavingsGoal({
      name: name.trim(),
      targetAmount: num,
      currentAmount: 0,
      deadline,
    });
    setName('');
    setTarget('');
    addToast({ title: 'Savings goal created', variant: 'success' });
  };

  const handleContribute = async (goalId: string) => {
    const amt = Number(contribAmounts[goalId]);
    const accId = contribAccounts[goalId] || accounts[0]?.id;
    if (!amt || amt <= 0 || !accId) return;
    await contributeToSavingsGoal(goalId, amt, accId);
    setContribAmounts((prev) => ({ ...prev, [goalId]: '' }));
    addToast({ title: 'Contribution recorded', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Savings Goals</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track targets and record contributions directly from your accounts
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Goal Name</label>
          <input
            type="text"
            placeholder="e.g. Emergency Fund"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">
            Target Amount ({sym})
          </label>
          <input
            type="number"
            min="1"
            step="0.01"
            placeholder="500000"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Target Date</label>
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="w-4 h-4" />
          Add Goal
        </button>
      </form>

      {goals.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-400">
          No savings goals yet. Create your first savings target above.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((g) => {
            const pct = g.targetAmount > 0 ? (g.currentAmount / g.targetAmount) * 100 : 0;
            return (
              <div
                key={g.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600">
                      <PiggyBank className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold">{g.name}</h3>
                      <p className="text-xs text-slate-500">
                        Target date: {formatDate(g.deadline, settings.dateFormat)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => deleteSavingsGoal(g.id)}
                    className="text-slate-400 hover:text-rose-500 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span>
                      Saved: <strong>{formatCurrency(g.currentAmount, sym)}</strong>
                    </span>
                    <span>
                      Goal: <strong>{formatCurrency(g.targetAmount, sym)}</strong> ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <input
                    type="number"
                    min="1"
                    placeholder="Amount"
                    value={contribAmounts[g.id] ?? ''}
                    onChange={(e) =>
                      setContribAmounts((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                    className="w-28 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={contribAccounts[g.id] ?? accounts[0]?.id ?? ''}
                    onChange={(e) =>
                      setContribAccounts((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                    className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => handleContribute(g.id)}
                    className="rounded-xl bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Contribute
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

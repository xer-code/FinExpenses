import { useState } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound, MonitorSmartphone, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppSettings, useBackupLogs, useTransactions } from '../db/hooks';
import { clearAllFinancialData, updateAppSettings } from '../db/operations';
import { callAIProvider } from '../services/aiService';
import { useUIStore } from '../store/uiStore';
import type { AIProvider, DateFormatOption } from '../types/finance';
import { CURRENCIES } from '../utils/format';

export function SettingsPage() {
  const settings = useAppSettings();
  const transactions = useTransactions();
  const backupLogs = useBackupLogs();
  const addToast = useUIStore((s) => s.addToast);

  const [testingAI, setTestingAI] = useState(false);
  const [confirmClearStep, setConfirmClearStep] = useState<0 | 1 | 2>(0);
  const [confirmText, setConfirmText] = useState('');

  const lastBackup = backupLogs.find((b) => b.type === 'full_json');

  const handleCurrencyChange = async (code: string) => {
    const found = CURRENCIES.find((c) => c.code === code);
    if (!found) return;
    await updateAppSettings({ currency: found.code, currencySymbol: found.symbol });
    addToast({ title: `Currency updated to ${found.name}`, variant: 'success' });
  };

  const handleTestAI = async () => {
    setTestingAI(true);
    try {
      const res = await callAIProvider(
        settings,
        'Reply with "Connection successful" in 3 words.'
      );
      addToast({
        title: `Connected to ${res.provider.toUpperCase()}`,
        description: res.content,
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'AI Connection Failed',
        description: err instanceof Error ? err.message : 'Check configuration',
        variant: 'error',
      });
    } finally {
      setTestingAI(false);
    }
  };

  const handleClearAll = async () => {
    if (confirmText.trim() !== 'DELETE') return;
    await clearAllFinancialData();
    setConfirmClearStep(0);
    setConfirmText('');
    addToast({ title: 'All financial records cleared', variant: 'warning' });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Application Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Preferences, AI provider configuration, data management, and PWA installation
        </p>
      </div>

      {/* General Preferences */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="text-sm font-bold">General & Financial Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Preferred Currency
            </label>
            <select
              value={settings.currency}
              onChange={(e) => handleCurrencyChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Date Format</label>
            <select
              value={settings.dateFormat}
              onChange={(e) =>
                updateAppSettings({ dateFormat: e.target.value as DateFormatOption })
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Financial Month Start Day
            </label>
            <input
              type="number"
              min={1}
              max={28}
              value={settings.financialMonthStartDay}
              onChange={(e) =>
                updateAppSettings({
                  financialMonthStartDay: Math.max(1, Math.min(28, Number(e.target.value) || 1)),
                })
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* AI Configuration */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-bold">Optional AI Assistant Configuration</h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          AI is completely optional. Your API key is stored only in this browser&apos;s IndexedDB
          and never hardcoded. Only aggregated summaries are sent when you explicitly request AI
          analysis.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">AI Provider</label>
            <select
              value={settings.aiProvider}
              onChange={(e) => updateAppSettings({ aiProvider: e.target.value as AIProvider })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="none">Disabled (Offline Local Insights Only)</option>
              <option value="openai">OpenAI API (Requires Internet)</option>
              <option value="ollama">Ollama (Local AI Server)</option>
            </select>
          </div>

          {settings.aiProvider === 'openai' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">OpenAI Model</label>
                <input
                  type="text"
                  value={settings.openaiModel}
                  onChange={(e) => updateAppSettings({ openaiModel: e.target.value })}
                  placeholder="gpt-4o-mini"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  OpenAI API Key
                </label>
                <input
                  type="password"
                  value={settings.openaiApiKey}
                  onChange={(e) => updateAppSettings({ openaiApiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          {settings.aiProvider === 'ollama' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Ollama Endpoint URL
                </label>
                <input
                  type="text"
                  value={settings.ollamaUrl}
                  onChange={(e) => updateAppSettings({ ollamaUrl: e.target.value })}
                  placeholder="http://localhost:11434"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Ollama Model</label>
                <input
                  type="text"
                  value={settings.ollamaModel}
                  onChange={(e) => updateAppSettings({ ollamaModel: e.target.value })}
                  placeholder="llama3.2"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex gap-4 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.aiIncludeBudgets}
                onChange={(e) => updateAppSettings({ aiIncludeBudgets: e.target.checked })}
              />
              Include budget summary
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.aiIncludeGoals}
                onChange={(e) => updateAppSettings({ aiIncludeGoals: e.target.checked })}
              />
              Include savings goals
            </label>
          </div>

          {settings.aiProvider !== 'none' && (
            <button
              onClick={handleTestAI}
              disabled={testingAI}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {testingAI ? 'Testing...' : 'Test AI Connection'}
            </button>
          )}
        </div>
      </section>

      {/* Data Backup & PWA */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Data Management & Backups</h2>
          <Link to="/backup" className="text-xs font-semibold text-blue-600 hover:underline">
            Open Backup & Restore →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
            <p className="text-slate-500">Stored Transactions</p>
            <p className="text-base font-bold mt-0.5">{transactions.length}</p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
            <p className="text-slate-500">Last Full Backup</p>
            <p className="text-sm font-semibold mt-0.5">
              {lastBackup ? new Date(lastBackup.date).toLocaleDateString() : 'Never'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
            <p className="text-slate-500">Backup Reminder (Days)</p>
            <input
              type="number"
              min={1}
              max={90}
              value={settings.backupReminderDays}
              onChange={(e) =>
                updateAppSettings({ backupReminderDays: Math.max(1, Number(e.target.value) || 7) })
              }
              className="mt-1 w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
            />
          </div>
        </div>
      </section>

      {/* PWA Install Instructions */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <MonitorSmartphone className="w-4 h-4 text-emerald-500" />
          <h2 className="text-sm font-bold">Install as Offline App (PWA)</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1">
            <p className="font-semibold text-slate-900 dark:text-slate-100">Windows / Desktop (Chrome or Edge)</p>
            <p>Click the <strong>Install</strong> icon in the browser address bar (or Menu → Apps → Install FinExpense) to run as a standalone offline desktop app.</p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1">
            <p className="font-semibold text-slate-900 dark:text-slate-100">Android (Chrome)</p>
            <p>Tap the browser <strong>⋮ Menu</strong> → <strong>Add to Home screen</strong> or <strong>Install app</strong> for full-screen offline access.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="w-4 h-4" />
          <span>Data is stored locally in this browser/device and is not synced across devices.</span>
        </div>
      </section>

      {/* Danger Zone: Clear All Data */}
      <section className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/10 p-5 space-y-3">
        <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
          <AlertTriangle className="w-4 h-4" />
          <h2 className="text-sm font-bold">Danger Zone — Clear All Financial Records</h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Permanently erases all transactions, budgets, savings goals, obligations, and custom
          accounts on this device. Export a JSON backup first.
        </p>

        {confirmClearStep === 0 && (
          <button
            onClick={() => setConfirmClearStep(1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Financial Data
          </button>
        )}

        {confirmClearStep === 1 && (
          <div className="space-y-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 p-4 text-xs">
            <p className="font-semibold text-rose-600">
              Are you sure? This cannot be undone unless you have a JSON backup.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmClearStep(0)}
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              >
                Cancel
              </button>
              <button
                onClick={() => setConfirmClearStep(2)}
                className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white"
              >
                Yes, Proceed to Final Confirmation
              </button>
            </div>
          </div>
        )}

        {confirmClearStep === 2 && (
          <div className="space-y-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 p-4 text-xs">
            <p className="font-semibold">
              Type <code>DELETE</code> to confirm permanent erasure:
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
              />
              <button
                disabled={confirmText.trim() !== 'DELETE'}
                onClick={handleClearAll}
                className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white disabled:opacity-40"
              >
                Erase Everything
              </button>
              <button
                onClick={() => {
                  setConfirmClearStep(0);
                  setConfirmText('');
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

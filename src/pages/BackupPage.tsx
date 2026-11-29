import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Upload,
} from 'lucide-react';
import { useBackupLogs } from '../db/hooks';
import {
  exportFullBackupJSON,
  exportTransactionsCSV,
  restoreBackupPayload,
  validateBackupPayload,
  type FinExpenseBackupPayload,
} from '../services/backupService';
import { useUIStore } from '../store/uiStore';

export function BackupPage() {
  const backupLogs = useBackupLogs();
  const addToast = useUIStore((s) => s.addToast);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pendingRestore, setPendingRestore] = useState<{
    payload: FinExpenseBackupPayload;
    filename: string;
  } | null>(null);
  const [restoreMode, setRestoreMode] = useState<'replace' | 'merge'>('merge');
  const [restoring, setRestoring] = useState(false);

  const lastFullBackup = backupLogs.find((b) => b.type === 'full_json');

  const handleExportJSON = async () => {
    const filename = await exportFullBackupJSON();
    addToast({ title: 'Backup downloaded', description: filename, variant: 'success' });
  };

  const handleExportCSV = async (filter: 'income' | 'expense' | 'all') => {
    const filename = await exportTransactionsCSV(filter);
    addToast({ title: 'CSV exported', description: filename, variant: 'success' });
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const check = validateBackupPayload(parsed);
      if (!check.valid || !check.payload) {
        addToast({
          title: 'Invalid Backup File',
          description: check.error,
          variant: 'error',
        });
        return;
      }
      setPendingRestore({ payload: check.payload, filename: file.name });
    } catch {
      addToast({
        title: 'Could not read file',
        description: 'Please select a valid FinExpense JSON backup.',
        variant: 'error',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoring(true);
    try {
      const count = await restoreBackupPayload(
        pendingRestore.payload,
        restoreMode,
        pendingRestore.filename
      );
      setPendingRestore(null);
      addToast({
        title: 'Backup restored successfully',
        description: `${count} records processed (${restoreMode} mode).`,
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Restore failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Backup & Restore</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Your data lives on this device. Export JSON backups regularly or export CSV spreadsheets.
        </p>
      </div>

      {/* Last Backup Status */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CheckCircle2
            className={`w-6 h-6 ${lastFullBackup ? 'text-emerald-500' : 'text-amber-500'}`}
          />
          <div>
            <p className="text-sm font-semibold">
              {lastFullBackup
                ? `Last full backup: ${new Date(lastFullBackup.date).toLocaleString()}`
                : 'No full JSON backup created yet'}
            </p>
            <p className="text-xs text-slate-500">
              {lastFullBackup
                ? `File: ${lastFullBackup.filename} (${lastFullBackup.recordCount} records)`
                : 'Create a full JSON backup to protect against browser storage clearing.'}
            </p>
          </div>
        </div>
        <button
          onClick={handleExportJSON}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 shrink-0"
        >
          <Download className="w-4 h-4" />
          Export Full JSON Backup
        </button>
      </div>

      {/* Restore + CSV Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-sm font-bold">Restore from JSON Backup</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select a previously exported <code>.json</code> backup file. You will see a verification
            preview before any data is modified.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelected}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Upload className="w-4 h-4" />
            Choose Backup File (.json)
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-sm font-bold">Export CSV Spreadsheets</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Download clean CSV files for Excel, LibreOffice Calc, or personal archiving.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleExportCSV('income')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Income CSV
            </button>
            <button
              onClick={() => handleExportCSV('expense')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Expenses CSV
            </button>
            <button
              onClick={() => handleExportCSV('all')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
            >
              <FileSpreadsheet className="w-4 h-4" />
              All Transactions CSV
            </button>
          </div>
        </div>
      </div>

      {/* Restore Verification Modal */}
      {pendingRestore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-amber-600">
              <AlertTriangle className="w-5 h-5" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Verify & Confirm Backup Restore
              </h2>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3.5 text-xs space-y-1">
              <p>
                <strong>File:</strong> {pendingRestore.filename}
              </p>
              <p>
                <strong>Exported At:</strong>{' '}
                {new Date(pendingRestore.payload.exportedAt).toLocaleString()}
              </p>
              <div className="grid grid-cols-2 gap-1 pt-2 text-slate-600 dark:text-slate-300">
                <span>Accounts: {pendingRestore.payload.data.accounts.length}</span>
                <span>Transactions: {pendingRestore.payload.data.transactions.length}</span>
                <span>Budgets: {pendingRestore.payload.data.budgets?.length ?? 0}</span>
                <span>Savings Goals: {pendingRestore.payload.data.savingsGoals?.length ?? 0}</span>
                <span>Obligations: {pendingRestore.payload.data.obligations?.length ?? 0}</span>
                <span>Categories: {pendingRestore.payload.data.categories.length}</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold">Choose restore mode:</p>
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
                <input
                  type="radio"
                  name="restoreMode"
                  checked={restoreMode === 'merge'}
                  onChange={() => setRestoreMode('merge')}
                  className="mt-0.5"
                />
                <div className="text-xs">
                  <p className="font-semibold">Merge with existing records (Recommended)</p>
                  <p className="text-slate-500">
                    Keeps your current local records and adds/updates records from the backup.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 p-3 cursor-pointer">
                <input
                  type="radio"
                  name="restoreMode"
                  checked={restoreMode === 'replace'}
                  onChange={() => setRestoreMode('replace')}
                  className="mt-0.5"
                />
                <div className="text-xs">
                  <p className="font-semibold text-rose-600 dark:text-rose-400">
                    Replace all existing records
                  </p>
                  <p className="text-slate-500">
                    Permanently deletes all current local records and replaces them with this backup.
                  </p>
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setPendingRestore(null)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                disabled={restoring}
                onClick={handleConfirmRestore}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                  restoreMode === 'replace' ? 'bg-rose-600' : 'bg-blue-600'
                }`}
              >
                {restoring ? 'Restoring...' : `Confirm ${restoreMode === 'replace' ? 'Replace' : 'Merge'}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Backup History */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-2 mb-3">
          <History className="w-4 h-4 text-slate-400" />
          <h2 className="text-sm font-semibold">Backup & Export History</h2>
        </div>
        {backupLogs.length === 0 ? (
          <p className="text-xs text-slate-400">No backup or export activity logged yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {backupLogs.slice(0, 10).map((b) => (
              <div key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{b.filename}</p>
                  <p className="text-[11px] text-slate-400">
                    {b.type.replace(/_/g, ' ').toUpperCase()} • {b.recordCount} records
                  </p>
                </div>
                <span className="text-slate-400">{new Date(b.date).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

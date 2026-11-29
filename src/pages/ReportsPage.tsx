import { useMemo, useState } from 'react';
import { Download, Eye, FileText } from 'lucide-react';
import {
  useAccounts,
  useAIRecommendations,
  useAppSettings,
  useBudgets,
  useCategories,
  useSavingsGoals,
  useTransactions,
} from '../db/hooks';
import { computeBudgetPerformance, computeMonthlySummary } from '../services/analyticsService';
import {
  generateFinancialReportPDF,
  getDescriptiveReportFilename,
  type ReportKind,
} from '../services/pdfReportService';
import { useUIStore } from '../store/uiStore';
import { formatCurrency, formatDate, formatMonthLabel, getMonthKey, todayISO } from '../utils/format';

const REPORT_OPTIONS: { kind: ReportKind; label: string; description: string }[] = [
  {
    kind: 'monthly',
    label: 'Monthly Financial Report',
    description: 'Full monthly summary, balances, categories, budgets, chart & AI assessment',
  },
  {
    kind: 'daily',
    label: 'Daily Financial Report',
    description: 'Single-day transactions and net flow',
  },
  {
    kind: 'weekly',
    label: 'Weekly Financial Report',
    description: '7-day spending and income breakdown',
  },
  {
    kind: 'custom',
    label: 'Custom Date-Range Report',
    description: 'Flexible start and end date report',
  },
  {
    kind: 'income_statement',
    label: 'Income Statement',
    description: 'All income records within selected dates',
  },
  {
    kind: 'expense_statement',
    label: 'Expense Statement',
    description: 'All expense records within selected dates',
  },
  {
    kind: 'transaction_history',
    label: 'Transaction History',
    description: 'Complete ledger of transactions',
  },
  {
    kind: 'budget_performance',
    label: 'Budget Performance Report',
    description: 'Budget limits vs. actual spending',
  },
  {
    kind: 'savings_progress',
    label: 'Savings Progress Report',
    description: 'Goal targets, saved amounts, and completion %',
  },
];

export function ReportsPage() {
  const transactions = useTransactions();
  const categories = useCategories();
  const accounts = useAccounts();
  const budgets = useBudgets();
  const goals = useSavingsGoals();
  const aiRecommendations = useAIRecommendations();
  const settings = useAppSettings();
  const addToast = useUIStore((s) => s.addToast);

  const [kind, setKind] = useState<ReportKind>('monthly');
  const [monthKey, setMonthKey] = useState(getMonthKey());
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(todayISO());
  const [showPreview, setShowPreview] = useState(true);

  const sym = settings.currencySymbol;
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const params = {
    kind,
    monthKey,
    startDate: kind === 'daily' ? endDate : startDate,
    endDate,
    transactions,
    categories,
    accounts,
    budgets,
    goals,
    aiRecommendations,
    settings,
  };

  const previewFilename = getDescriptiveReportFilename(params);
  const summary = computeMonthlySummary(transactions, categories, accounts, monthKey);
  const budgetPerf = computeBudgetPerformance(budgets, transactions, categories, monthKey);

  const handleDownload = () => {
    const { doc, filename } = generateFinancialReportPDF(params);
    doc.save(filename);
    addToast({ title: 'PDF Report Downloaded', description: filename, variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">PDF Financial Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generated 100% locally on your device with jsPDF — works offline
          </p>
        </div>
        <button
          onClick={handleDownload}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90"
        >
          <Download className="w-4 h-4" />
          Download PDF
        </button>
      </div>

      {/* Report Selector & Parameters */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {REPORT_OPTIONS.map((opt) => (
            <button
              key={opt.kind}
              onClick={() => setKind(opt.kind)}
              className={`text-left rounded-xl border p-3 transition ${
                kind === opt.kind
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>{opt.label}</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">{opt.description}</p>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          {(kind === 'monthly' || kind === 'budget_performance') && (
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Report Month</label>
              <input
                type="month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
          )}

          {kind !== 'monthly' && kind !== 'budget_performance' && kind !== 'savings_progress' && (
            <>
              {kind !== 'daily' && (
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  {kind === 'daily' ? 'Report Date' : 'End Date'}
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>
            </>
          )}

          <div className="flex-1 text-xs text-slate-500">
            Filename: <code className="text-slate-700 dark:text-slate-300">{previewFilename}</code>
          </div>

          <button
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
          >
            <Eye className="w-3.5 h-3.5" />
            {showPreview ? 'Hide Preview' : 'Show Preview'}
          </button>
        </div>
      </div>

      {/* In-App Report Preview */}
      {showPreview && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">FinExpense Financial Report</h2>
              <p className="text-xs text-slate-300">
                {REPORT_OPTIONS.find((o) => o.kind === kind)?.label} •{' '}
                {kind === 'monthly' || kind === 'budget_performance'
                  ? formatMonthLabel(monthKey)
                  : `${formatDate(params.startDate, settings.dateFormat)} – ${formatDate(params.endDate, settings.dateFormat)}`}
              </p>
            </div>
            <span className="text-xs text-slate-400">Preview</span>
          </div>

          <div className="p-6 space-y-5 text-xs">
            {kind === 'monthly' ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
                    <p className="text-slate-500">Opening Balance</p>
                    <p className="text-sm font-bold mt-1">
                      {formatCurrency(summary.openingBalance, sym)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-3">
                    <p className="text-emerald-700 dark:text-emerald-300">Total Income</p>
                    <p className="text-sm font-bold mt-1 text-emerald-700 dark:text-emerald-300">
                      {formatCurrency(summary.totalIncome, sym)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 p-3">
                    <p className="text-rose-700 dark:text-rose-300">Total Expenses</p>
                    <p className="text-sm font-bold mt-1 text-rose-700 dark:text-rose-300">
                      {formatCurrency(summary.totalExpenses, sym)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
                    <p className="text-slate-500">Closing Balance</p>
                    <p className="text-sm font-bold mt-1">
                      {formatCurrency(summary.closingBalance, sym)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="font-bold mb-2">Expense Breakdown</h3>
                    {summary.expenseByCategory.length === 0 ? (
                      <p className="text-slate-400">No expenses for this month.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {summary.expenseByCategory.map((c) => (
                          <div key={c.categoryId} className="flex justify-between">
                            <span>{c.name}</span>
                            <span className="font-semibold">{formatCurrency(c.amount, sym)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold mb-2">Budget Performance</h3>
                    {budgetPerf.length === 0 ? (
                      <p className="text-slate-400">No budgets configured.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {budgetPerf.map((b) => (
                          <div key={b.budget.id} className="flex justify-between">
                            <span>{b.categoryName}</span>
                            <span className="font-semibold">
                              {formatCurrency(b.spent, sym)} / {formatCurrency(b.budget.amount, sym)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : kind === 'savings_progress' ? (
              <div className="space-y-2">
                {goals.map((g) => (
                  <div key={g.id} className="flex justify-between border-b border-slate-100 dark:border-slate-800 py-2">
                    <span className="font-medium">{g.name}</span>
                    <span>
                      {formatCurrency(g.currentAmount, sym)} / {formatCurrency(g.targetAmount, sym)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {transactions
                  .filter((t) => {
                    if (t.date < params.startDate || t.date > params.endDate) return false;
                    if (kind === 'income_statement') return t.type === 'income';
                    if (kind === 'expense_statement') return t.type === 'expense';
                    return true;
                  })
                  .slice(0, 25)
                  .map((t) => (
                    <div
                      key={t.id}
                      className="flex justify-between border-b border-slate-100 dark:border-slate-800 py-1.5"
                    >
                      <span>
                        {formatDate(t.date, settings.dateFormat)} •{' '}
                        {t.type === 'transfer' ? 'Transfer' : catMap.get(t.categoryId) ?? 'Other'}
                      </span>
                      <span className="font-semibold">{formatCurrency(t.amount, sym)}</span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

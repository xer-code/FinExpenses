import { useState } from 'react';
import { Bot, Loader2, Send, Sparkles, WifiOff, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  useAIRecommendations,
  useAppSettings,
  useBudgets,
  useCategories,
  useSavingsGoals,
  useTransactions,
} from '../db/hooks';
import { buildAggregatedContext, runAndSaveAIAnalysis } from '../services/aiService';
import {
  computeBudgetPerformance,
  computeMonthlySummary,
  generateLocalInsights,
} from '../services/analyticsService';
import { useUIStore } from '../store/uiStore';
import type { AIRecommendation } from '../types/finance';
import { getMonthKey, getPreviousMonthKey } from '../utils/format';

const QUICK_PROMPTS: { type: AIRecommendation['type']; label: string }[] = [
  { type: 'monthly_assessment', label: 'Monthly Assessment' },
  { type: 'spending_analysis', label: 'Spending Patterns' },
  { type: 'expense_reduction', label: 'Reduce Expenses' },
  { type: 'budget_suggestion', label: 'Budget Suggestions' },
  { type: 'next_month_plan', label: 'Next Month Plan' },
];

export function AIDrawer() {
  const isOpen = useUIStore((s) => s.isAIDrawerOpen);
  const setOpen = useUIStore((s) => s.setAIDrawerOpen);
  const isOnline = useUIStore((s) => s.isOnline);
  const addToast = useUIStore((s) => s.addToast);

  const settings = useAppSettings();
  const transactions = useTransactions();
  const categories = useCategories();
  const budgets = useBudgets();
  const goals = useSavingsGoals();
  const recommendations = useAIRecommendations();

  const [question, setQuestion] = useState('');
  const [taskType, setTaskType] = useState<AIRecommendation['type']>('accountability');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const monthKey = getMonthKey();
  const summary = computeMonthlySummary(transactions, categories, [], monthKey);
  const prevSummary = computeMonthlySummary(
    transactions,
    categories,
    [],
    getPreviousMonthKey(monthKey)
  );
  const budgetPerf = computeBudgetPerformance(budgets, transactions, categories, monthKey);
  const localInsights = generateLocalInsights(
    summary,
    prevSummary,
    budgetPerf,
    goals,
    settings.currencySymbol
  );

  const isConfigured = settings.aiProvider !== 'none';
  const canCallOnline =
    settings.aiProvider === 'ollama' || (settings.aiProvider === 'openai' && isOnline);

  const handleRun = async (type: AIRecommendation['type'], customQ?: string) => {
    setLoading(true);
    try {
      const ctx = buildAggregatedContext(
        transactions,
        categories,
        budgets,
        goals,
        settings,
        monthKey
      );
      await runAndSaveAIAnalysis(type, ctx, settings, customQ);
      setQuestion('');
      addToast({ title: 'AI analysis saved locally', variant: 'success' });
    } catch (err) {
      addToast({
        title: 'AI Analysis Unavailable',
        description: err instanceof Error ? err.message : 'Check your AI settings or connection.',
        variant: 'warning',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                AI Financial Assistant
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {settings.aiProvider === 'none'
                  ? 'Offline local insights active'
                  : `Provider: ${settings.aiProvider.toUpperCase()} • Aggregated data only`}
              </p>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!isConfigured && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-200">
              AI provider is not configured. FinExpense works 100% offline with local analytics below,
              or you can configure OpenAI / Ollama in{' '}
              <Link
                to="/settings"
                onClick={() => setOpen(false)}
                className="font-semibold underline"
              >
                Settings
              </Link>
              .
            </div>
          )}

          {settings.aiProvider === 'openai' && !isOnline && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-3 text-xs text-slate-700 dark:text-slate-300">
              <WifiOff className="w-4 h-4 shrink-0 text-amber-500" />
              <span>You are offline. OpenAI analysis requires an internet connection.</span>
            </div>
          )}

          {/* Offline Local Insights (Always Available) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
              Offline Local Insights
            </div>
            <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
              {localInsights.map((ins, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-emerald-500 font-bold">•</span>
                  <span>{ins}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Quick AI Actions */}
          {isConfigured && (
            <div>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                On-Demand AI Analysis (sends summary only)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp.type}
                    disabled={loading || !canCallOnline}
                    onClick={() => handleRun(qp.type)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Saved Recommendations History */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Saved AI Recommendations ({recommendations.length})
            </p>
            {recommendations.length === 0 ? (
              <p className="text-xs text-slate-400">
                No AI recommendations saved yet. Run an analysis above when connected.
              </p>
            ) : (
              recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-semibold uppercase text-blue-600 dark:text-blue-400">
                      {rec.type.replace(/_/g, ' ')}
                    </span>
                    <span>
                      {rec.provider.toUpperCase()} • {new Date(rec.generatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  {rec.prompt && (
                    <p className="text-xs italic text-slate-500">“{rec.prompt}”</p>
                  )}
                  <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                    {rec.content}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Custom Question Input */}
        {isConfigured && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!question.trim()) return;
              handleRun(taskType, question.trim());
            }}
            className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-2"
          >
            <div className="flex gap-2">
              <select
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as AIRecommendation['type'])}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs"
              >
                <option value="accountability">Accountability Q&A</option>
                <option value="affordability">Can I Afford This?</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g., Can I afford a ₦150,000 laptop this month?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={loading || !canCallOnline}
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={loading || !canCallOnline || !question.trim()}
                className="flex items-center justify-center rounded-xl bg-blue-600 px-3.5 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

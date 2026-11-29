import { saveAIRecommendation } from '../db/operations';
import type {
  AIRecommendation,
  AppSettings,
  Budget,
  Category,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { getMonthKey, getPreviousMonthKey } from '../utils/format';
import { computeBudgetPerformance, computeMonthlySummary } from './analyticsService';

export interface FinancialAggregateContext {
  monthKey: string;
  currencySymbol: string;
  totalIncome: number;
  totalExpenses: number;
  netCashFlow: number;
  savingsRate: number;
  essentialExpenses: number;
  nonEssentialExpenses: number;
  previousMonthIncome: number;
  previousMonthExpenses: number;
  topExpenseCategories: { name: string; amount: number }[];
  budgets?: { name: string; limit: number; spent: number }[];
  goals?: { name: string; target: number; current: number }[];
}

export function buildAggregatedContext(
  transactions: Transaction[],
  categories: Category[],
  budgets: Budget[],
  goals: SavingsGoal[],
  settings: AppSettings,
  monthKey = getMonthKey()
): FinancialAggregateContext {
  const prevKey = getPreviousMonthKey(monthKey);
  const summary = computeMonthlySummary(transactions, categories, [], monthKey);
  const prevSummary = computeMonthlySummary(transactions, categories, [], prevKey);
  const budgetPerf = computeBudgetPerformance(budgets, transactions, categories, monthKey);

  return {
    monthKey,
    currencySymbol: settings.currencySymbol,
    totalIncome: summary.totalIncome,
    totalExpenses: summary.totalExpenses,
    netCashFlow: summary.netCashFlow,
    savingsRate: Number(summary.savingsRate.toFixed(1)),
    essentialExpenses: summary.essentialExpenses,
    nonEssentialExpenses: summary.nonEssentialExpenses,
    previousMonthIncome: prevSummary.totalIncome,
    previousMonthExpenses: prevSummary.totalExpenses,
    topExpenseCategories: summary.expenseByCategory.slice(0, 6).map((c) => ({
      name: c.name,
      amount: c.amount,
    })),
    budgets: settings.aiIncludeBudgets
      ? budgetPerf.map((b) => ({
          name: b.categoryName,
          limit: b.budget.amount,
          spent: b.spent,
        }))
      : undefined,
    goals: settings.aiIncludeGoals
      ? goals.map((g) => ({
          name: g.name,
          target: g.targetAmount,
          current: g.currentAmount,
        }))
      : undefined,
  };
}

function buildPromptForTask(
  taskType: AIRecommendation['type'],
  ctx: FinancialAggregateContext,
  customQuestion?: string
): string {
  const base = `You are a private, practical personal finance advisor.
Here is the user's aggregated financial summary for ${ctx.monthKey} (currency: ${ctx.currencySymbol}):
${JSON.stringify(ctx, null, 2)}

Provide concise, actionable, numbered advice tailored to this data. Do not ask for sensitive credentials.`;

  switch (taskType) {
    case 'spending_analysis':
      return `${base}\n\nTask: Analyze spending patterns, essential vs non-essential balance, and month-over-month changes.`;
    case 'monthly_assessment':
      return `${base}\n\nTask: Provide an overall monthly financial assessment covering cash flow health, savings rate, and key highlights.`;
    case 'expense_reduction':
      return `${base}\n\nTask: Identify top areas where expenses can be realistically reduced without hurting essentials.`;
    case 'budget_suggestion':
      return `${base}\n\nTask: Suggest realistic monthly budget allocations based on current income and spending categories.`;
    case 'affordability':
      return `${base}\n\nTask: Assess purchase affordability for the following user question: "${customQuestion || 'General discretionary purchase'}"`;
    case 'next_month_plan':
      return `${base}\n\nTask: Create a clear, step-by-step financial plan for next month to improve net cash flow and savings.`;
    case 'accountability':
    default:
      return `${base}\n\nUser question: "${customQuestion || 'How am I doing financially this month?'}"`;
  }
}

export async function callAIProvider(
  settings: AppSettings,
  prompt: string
): Promise<{ content: string; provider: 'openai' | 'ollama' }> {
  if (settings.aiProvider === 'none') {
    throw new Error('AI is disabled. Configure OpenAI or Ollama in Settings.');
  }

  if (settings.aiProvider === 'openai') {
    if (!navigator.onLine) {
      throw new Error('Internet connection required for OpenAI analysis.');
    }
    if (!settings.openaiApiKey.trim()) {
      throw new Error('OpenAI API key is not configured in Settings.');
    }

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.openaiApiKey.trim()}`,
      },
      body: JSON.stringify({
        model: settings.openaiModel || 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful, concise personal finance assistant.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.4,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`OpenAI API error (${res.status}): ${errText}`);
    }

    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content?.trim();
    if (!content) throw new Error('Empty response from OpenAI.');
    return { content, provider: 'openai' };
  }

  // Ollama (local)
  const baseUrl = (settings.ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.ollamaModel || 'llama3.2',
      stream: false,
      messages: [
        { role: 'system', content: 'You are a helpful, concise personal finance assistant.' },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Ollama error (${res.status}): Ensure Ollama is running at ${baseUrl}`);
  }

  const json = await res.json();
  const content = json?.message?.content?.trim();
  if (!content) throw new Error('Empty response from Ollama.');
  return { content, provider: 'ollama' };
}

export async function runAndSaveAIAnalysis(
  taskType: AIRecommendation['type'],
  ctx: FinancialAggregateContext,
  settings: AppSettings,
  customQuestion?: string
): Promise<AIRecommendation> {
  const prompt = buildPromptForTask(taskType, ctx, customQuestion);
  const { content, provider } = await callAIProvider(settings, prompt);

  return saveAIRecommendation({
    type: taskType,
    prompt: customQuestion,
    content,
    monthKey: ctx.monthKey,
    provider,
  });
}

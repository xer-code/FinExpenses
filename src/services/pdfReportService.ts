import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  Account,
  AIRecommendation,
  AppSettings,
  Budget,
  Category,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { formatDate, formatMonthLabel, getMonthKey, getPreviousMonthKey, todayISO } from '../utils/format';
import { computeBudgetPerformance, computeMonthlySummary } from './analyticsService';

export type ReportKind =
  | 'monthly'
  | 'daily'
  | 'weekly'
  | 'custom'
  | 'income_statement'
  | 'expense_statement'
  | 'transaction_history'
  | 'budget_performance'
  | 'savings_progress';

export interface ReportParams {
  kind: ReportKind;
  monthKey: string;
  startDate: string;
  endDate: string;
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  budgets: Budget[];
  goals: SavingsGoal[];
  aiRecommendations: AIRecommendation[];
  settings: AppSettings;
}

function pdfMoney(amount: number, symbol: string): string {
  // jsPDF's built-in Helvetica lacks U+20A6 (₦); map ₦ -> NGN for clean PDF rendering
  const prefix = symbol === '₦' ? 'NGN ' : `${symbol} `;
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${amount < 0 ? '-' : ''}${prefix}${formatted}`;
}

function addHeaderAndFooter(doc: jsPDF, title: string, subtitle: string) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);

    // Top brand bar
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, pageWidth, 24, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('FinExpense', 14, 11);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Private Local-First Personal Finance Report', 14, 18);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(title, pageWidth - 14, 11, { align: 'right' });
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(subtitle, pageWidth - 14, 18, { align: 'right' });

    // Footer
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 14, pageWidth - 14, pageHeight - 14);
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.text(`Generated on ${new Date().toLocaleDateString()} • Local Device Data`, 14, pageHeight - 8);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }
}

function drawExpenseChartToDataURL(
  items: { name: string; amount: number; color: string }[]
): string | null {
  if (typeof document === 'undefined' || items.length === 0) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const topItems = items.slice(0, 6);
  const maxVal = Math.max(...topItems.map((i) => i.amount), 1);
  const leftPad = 160;
  const rightPad = 90;
  const barAreaWidth = canvas.width - leftPad - rightPad;
  const rowHeight = 32;

  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('Top Expense Categories', 12, 20);

  topItems.forEach((item, idx) => {
    const y = 38 + idx * rowHeight;
    ctx.fillStyle = '#334155';
    ctx.font = '12px sans-serif';
    const label = item.name.length > 20 ? item.name.slice(0, 19) + '…' : item.name;
    ctx.fillText(label, 12, y + 16);

    const w = Math.max(4, (item.amount / maxVal) * barAreaWidth);
    ctx.fillStyle = item.color || '#3b82f6';
    ctx.fillRect(leftPad, y + 4, w, 16);

    ctx.fillStyle = '#0f172a';
    ctx.font = '11px sans-serif';
    ctx.fillText(item.amount.toLocaleString(), leftPad + w + 8, y + 16);
  });

  return canvas.toDataURL('image/png');
}

export function getDescriptiveReportFilename(params: ReportParams): string {
  const monthName = formatMonthLabel(params.monthKey).replace(/\s+/g, '_');
  switch (params.kind) {
    case 'monthly':
      return `Personal_Financial_Report_${monthName}.pdf`;
    case 'daily':
      return `Daily_Financial_Report_${params.startDate}.pdf`;
    case 'weekly':
      return `Weekly_Financial_Report_${params.startDate}_to_${params.endDate}.pdf`;
    case 'custom':
      return `Custom_Financial_Report_${params.startDate}_to_${params.endDate}.pdf`;
    case 'income_statement':
      return `Income_Statement_${params.startDate}_to_${params.endDate}.pdf`;
    case 'expense_statement':
      return `Expense_Statement_${params.startDate}_to_${params.endDate}.pdf`;
    case 'transaction_history':
      return `Transaction_History_${params.startDate}_to_${params.endDate}.pdf`;
    case 'budget_performance':
      return `Budget_Performance_Report_${monthName}.pdf`;
    case 'savings_progress':
      return `Savings_Progress_Report_${todayISO()}.pdf`;
  }
}

export function generateFinancialReportPDF(params: ReportParams): { doc: jsPDF; filename: string } {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const sym = params.settings.currencySymbol;
  const catMap = new Map(params.categories.map((c) => [c.id, c.name]));
  const accMap = new Map(params.accounts.map((a) => [a.id, a.name]));

  let title = 'Monthly Financial Report';
  let subtitle = formatMonthLabel(params.monthKey);
  let y = 34;

  const ensureSpace = (needed = 30) => {
    if (y + needed > 275) {
      doc.addPage();
      y = 32;
    }
  };

  if (params.kind === 'monthly') {
    const summary = computeMonthlySummary(
      params.transactions,
      params.categories,
      params.accounts,
      params.monthKey
    );
    const prevKey = getPreviousMonthKey(params.monthKey);
    const prevSummary = computeMonthlySummary(
      params.transactions,
      params.categories,
      params.accounts,
      prevKey
    );
    const budgetPerf = computeBudgetPerformance(
      params.budgets,
      params.transactions,
      params.categories,
      params.monthKey
    );

    const savingsContribs = params.transactions
      .filter(
        (t) =>
          getMonthKey(t.date) === params.monthKey &&
          t.note?.toLowerCase().includes('savings contribution')
      )
      .reduce((s, t) => s + t.amount, 0);

    // Executive Summary Table
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('1. Executive Summary', 14, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Metric', 'Current Month', 'Previous Month']],
      body: [
        ['Opening Balance', pdfMoney(summary.openingBalance, sym), pdfMoney(prevSummary.openingBalance, sym)],
        ['Total Income', pdfMoney(summary.totalIncome, sym), pdfMoney(prevSummary.totalIncome, sym)],
        ['Total Expenses', pdfMoney(summary.totalExpenses, sym), pdfMoney(prevSummary.totalExpenses, sym)],
        ['Net Cash Flow', pdfMoney(summary.netCashFlow, sym), pdfMoney(prevSummary.netCashFlow, sym)],
        ['Closing Balance', pdfMoney(summary.closingBalance, sym), pdfMoney(prevSummary.closingBalance, sym)],
        ['Savings Contributions', pdfMoney(savingsContribs, sym), '-'],
        ['Essential Spending', pdfMoney(summary.essentialExpenses, sym), pdfMoney(prevSummary.essentialExpenses, sym)],
        ['Non-Essential Spending', pdfMoney(summary.nonEssentialExpenses, sym), pdfMoney(prevSummary.nonEssentialExpenses, sym)],
      ],
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42] },
      margin: { left: 14, right: 14 },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

    // Income Breakdown
    ensureSpace(40);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('2. Income Breakdown', 14, y);
    y += 4;
    autoTable(doc, {
      startY: y,
      head: [['Category', 'Amount']],
      body:
        summary.incomeByCategory.length > 0
          ? summary.incomeByCategory.map((c) => [c.name, pdfMoney(c.amount, sym)])
          : [['No income recorded this month', '-']],
      theme: 'grid',
      headStyles: { fillColor: [16, 185, 129] },
      margin: { left: 14, right: 14 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

    // Expense Breakdown
    ensureSpace(40);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('3. Expense Breakdown by Category', 14, y);
    y += 4;
    autoTable(doc, {
      startY: y,
      head: [['Category', 'Type', 'Amount', 'Share']],
      body:
        summary.expenseByCategory.length > 0
          ? summary.expenseByCategory.map((c) => [
              c.name,
              c.isEssential ? 'Essential' : 'Non-Essential',
              pdfMoney(c.amount, sym),
              summary.totalExpenses > 0
                ? `${((c.amount / summary.totalExpenses) * 100).toFixed(1)}%`
                : '0%',
            ])
          : [['No expenses recorded this month', '-', '-', '-']],
      theme: 'grid',
      headStyles: { fillColor: [239, 68, 68] },
      margin: { left: 14, right: 14 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

    // Embedded Chart
    const chartUrl = drawExpenseChartToDataURL(summary.expenseByCategory);
    if (chartUrl) {
      ensureSpace(70);
      doc.addImage(chartUrl, 'PNG', 14, y, 180, 65);
      y += 72;
    }

    // Budget Performance
    ensureSpace(40);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('4. Budget Performance', 14, y);
    y += 4;
    autoTable(doc, {
      startY: y,
      head: [['Budget', 'Limit', 'Spent', 'Remaining', 'Status']],
      body:
        budgetPerf.length > 0
          ? budgetPerf.map((b) => [
              b.categoryName,
              pdfMoney(b.budget.amount, sym),
              pdfMoney(b.spent, sym),
              pdfMoney(b.remaining, sym),
              b.isOver ? 'Over Budget' : `${b.percentage.toFixed(0)}% Used`,
            ])
          : [['No budgets configured', '-', '-', '-', '-']],
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246] },
      margin: { left: 14, right: 14 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

    // AI Assessment & Next Month Recommendations
    const monthAI = params.aiRecommendations.filter((r) => r.monthKey === params.monthKey);
    if (monthAI.length > 0) {
      ensureSpace(40);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('5. AI Financial Assessment & Recommendations', 14, y);
      y += 6;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      for (const rec of monthAI.slice(0, 3)) {
        const lines = doc.splitTextToSize(`[${rec.type.toUpperCase()}] ${rec.content}`, 180);
        ensureSpace(lines.length * 4.5 + 6);
        doc.text(lines, 14, y);
        y += lines.length * 4.5 + 4;
      }
    }
  } else if (params.kind === 'budget_performance') {
    title = 'Budget Performance Report';
    subtitle = formatMonthLabel(params.monthKey);
    const budgetPerf = computeBudgetPerformance(
      params.budgets,
      params.transactions,
      params.categories,
      params.monthKey
    );
    autoTable(doc, {
      startY: y,
      head: [['Category', 'Period', 'Budget Limit', 'Spent', 'Remaining', 'Utilization']],
      body: budgetPerf.map((b) => [
        b.categoryName,
        b.budget.period,
        pdfMoney(b.budget.amount, sym),
        pdfMoney(b.spent, sym),
        pdfMoney(b.remaining, sym),
        `${b.percentage.toFixed(1)}%`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42] },
      margin: { left: 14, right: 14 },
    });
  } else if (params.kind === 'savings_progress') {
    title = 'Savings Progress Report';
    subtitle = `As of ${formatDate(todayISO(), params.settings.dateFormat)}`;
    autoTable(doc, {
      startY: y,
      head: [['Goal Name', 'Target Amount', 'Saved So Far', 'Remaining', 'Deadline', 'Progress']],
      body: params.goals.map((g) => {
        const pct = g.targetAmount > 0 ? ((g.currentAmount / g.targetAmount) * 100).toFixed(1) : '0';
        return [
          g.name,
          pdfMoney(g.targetAmount, sym),
          pdfMoney(g.currentAmount, sym),
          pdfMoney(Math.max(0, g.targetAmount - g.currentAmount), sym),
          formatDate(g.deadline, params.settings.dateFormat),
          `${pct}%`,
        ];
      }),
      theme: 'striped',
      headStyles: { fillColor: [16, 185, 129] },
      margin: { left: 14, right: 14 },
    });
  } else {
    // Daily, Weekly, Custom, Income Statement, Expense Statement, Transaction History
    const titleMap: Record<string, string> = {
      daily: 'Daily Financial Report',
      weekly: 'Weekly Financial Report',
      custom: 'Custom Date-Range Report',
      income_statement: 'Income Statement',
      expense_statement: 'Expense Statement',
      transaction_history: 'Transaction History Report',
    };
    title = titleMap[params.kind] ?? 'Financial Report';
    subtitle =
      params.startDate === params.endDate
        ? formatDate(params.startDate, params.settings.dateFormat)
        : `${formatDate(params.startDate, params.settings.dateFormat)} - ${formatDate(params.endDate, params.settings.dateFormat)}`;

    let filtered = params.transactions.filter(
      (t) => t.date >= params.startDate && t.date <= params.endDate
    );
    if (params.kind === 'income_statement') {
      filtered = filtered.filter((t) => t.type === 'income');
    } else if (params.kind === 'expense_statement') {
      filtered = filtered.filter((t) => t.type === 'expense');
    }

    const totalIn = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const totalOut = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    autoTable(doc, {
      startY: y,
      head: [['Summary Metric', 'Value']],
      body: [
        ['Total Records', String(filtered.length)],
        ['Total Income', pdfMoney(totalIn, sym)],
        ['Total Expenses', pdfMoney(totalOut, sym)],
        ['Net Flow', pdfMoney(totalIn - totalOut, sym)],
      ],
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42] },
      margin: { left: 14, right: 14 },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

    autoTable(doc, {
      startY: y,
      head: [['Date', 'Type', 'Category', 'Account', 'Amount', 'Note']],
      body: filtered.map((t) => [
        formatDate(t.date, params.settings.dateFormat),
        t.type.toUpperCase(),
        t.type === 'transfer' ? 'Transfer' : catMap.get(t.categoryId) ?? 'Other',
        accMap.get(t.accountId) ?? 'Account',
        pdfMoney(t.amount, sym),
        t.note || '-',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [51, 65, 85] },
      styles: { fontSize: 8 },
      margin: { left: 14, right: 14 },
    });
  }

  addHeaderAndFooter(doc, title, subtitle);
  const filename = getDescriptiveReportFilename(params);
  return { doc, filename };
}

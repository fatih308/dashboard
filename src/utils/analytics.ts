import {
  BudgetMap,
  GlobalFilters,
  Transaction,
} from '../types/finance';
import { formatMonthLabel, formatShortDate } from './formatters';

export interface KpiSummary {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  savingsAmount: number;
  savingsPercent: number;
  danaBalance: number;
  cashBalance: number;
  mbankingBalance: number;
  debtAmount: number;
  incomeCount: number;
  expenseCount: number;
  savingsRate: number;
}

export function filterTransactions(
  transactions: Transaction[],
  filters: GlobalFilters
): Transaction[] {
  return transactions.filter((tx) => {
    if (filters.month !== 'ALL' && tx.monthKey !== filters.month) return false;
    if (filters.category !== 'ALL' && tx.category !== filters.category) return false;
    if (filters.method !== 'ALL' && tx.method !== filters.method) return false;
    return true;
  });
}

export function computeKpiSummary(
  transactions: Transaction[],
  savingsTarget: number
): KpiSummary {
  let totalIncome = 0;
  let totalExpense = 0;
  let danaBalance = 0;
  let cashBalance = 0;
  let mbankingBalance = 0;
  let debtAmount = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const tx of transactions) {
    const signed = tx.type === 'Pemasukan' ? tx.amount : -tx.amount;

    if (tx.type === 'Pemasukan') {
      totalIncome += tx.amount;
      incomeCount++;
    } else {
      totalExpense += tx.amount;
      expenseCount++;
    }

    const m = tx.method.toLowerCase();
    if (m.includes('dana')) {
      danaBalance += signed;
    } else if (m.includes('cash') || m.includes('tunai')) {
      cashBalance += signed;
    } else if (m.includes('mbanking') || m.includes('qris') || m.includes('bank')) {
      mbankingBalance += signed;
    }

    const catLower = tx.category.toLowerCase();
    const descLower = tx.description.toLowerCase();
    if (
      catLower.includes('utang') ||
      catLower.includes('cicilan') ||
      catLower.includes('pinjam') ||
      descLower.includes('cicilan')
    ) {
      debtAmount += tx.amount;
    }
  }

  const netBalance = totalIncome - totalExpense;
  const savingsAmount = Math.max(0, netBalance);
  const savingsPercent =
    savingsTarget > 0 ? Math.min(999, (savingsAmount / savingsTarget) * 100) : 0;
  const savingsRate = totalIncome > 0 ? (netBalance / totalIncome) * 100 : 0;

  return {
    totalIncome,
    totalExpense,
    netBalance,
    savingsAmount,
    savingsPercent,
    danaBalance,
    cashBalance,
    mbankingBalance,
    debtAmount,
    incomeCount,
    expenseCount,
    savingsRate,
  };
}

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  percent: number;
  count: number;
  avgAmount: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  type: 'Pengeluaran' | 'Pemasukan' = 'Pengeluaran'
): CategoryBreakdownItem[] {
  const map = new Map<string, { amount: number; count: number }>();
  let total = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    total += tx.amount;
    const prev = map.get(tx.category) || { amount: 0, count: 0 };
    map.set(tx.category, {
      amount: prev.amount + tx.amount,
      count: prev.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([category, stats]) => ({
      category,
      amount: stats.amount,
      percent: total > 0 ? (stats.amount / total) * 100 : 0,
      count: stats.count,
      avgAmount: stats.count > 0 ? stats.amount / stats.count : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface MonthlyTrendItem {
  monthKey: string;
  monthLabel: string;
  income: number;
  expense: number;
  net: number;
}

export function computeMonthlyTrend(transactions: Transaction[]): MonthlyTrendItem[] {
  const map = new Map<string, { income: number; expense: number }>();

  for (const tx of transactions) {
    const prev = map.get(tx.monthKey) || { income: 0, expense: 0 };
    if (tx.type === 'Pemasukan') {
      prev.income += tx.amount;
    } else {
      prev.expense += tx.amount;
    }
    map.set(tx.monthKey, prev);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, val]) => ({
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      income: val.income,
      expense: val.expense,
      net: val.income - val.expense,
    }));
}

export interface BudgetComparisonItem {
  category: string;
  budget: number;
  actual: number;
  percentUsed: number;
  status: 'safe' | 'warning' | 'over';
}

export function computeBudgetComparison(
  transactions: Transaction[],
  budgets: BudgetMap,
  activeMonthCount: number
): BudgetComparisonItem[] {
  const expenseMap = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'Pengeluaran') continue;
    expenseMap.set(tx.category, (expenseMap.get(tx.category) || 0) + tx.amount);
  }

  const multiplier = Math.max(1, activeMonthCount);
  const categories = Array.from(
    new Set([...Object.keys(budgets), ...Array.from(expenseMap.keys())])
  );

  return categories
    .filter((cat) => (budgets[cat] || 0) > 0 || (expenseMap.get(cat) || 0) > 0)
    .map((category) => {
      const baseBudget = budgets[category] || 0;
      const scaledBudget = baseBudget * multiplier;
      const actual = expenseMap.get(category) || 0;
      const percentUsed = scaledBudget > 0 ? (actual / scaledBudget) * 100 : actual > 0 ? 100 : 0;
      const status: 'safe' | 'warning' | 'over' =
        scaledBudget > 0 && actual > scaledBudget
          ? 'over'
          : scaledBudget > 0 && percentUsed >= 80
          ? 'warning'
          : 'safe';

      return {
        category,
        budget: scaledBudget,
        actual,
        percentUsed,
        status,
      };
    })
    .sort((a, b) => b.actual - a.actual);
}

export interface CashflowBucket {
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

function getIsoWeekKey(isoDate: string): { key: string; label: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1); // Monday of that week
  const wy = date.getFullYear();
  const wm = String(date.getMonth() + 1).padStart(2, '0');
  const wd = String(date.getDate()).padStart(2, '0');
  const startIso = `${wy}-${wm}-${wd}`;
  return {
    key: startIso,
    label: `Mg ${formatShortDate(startIso)}`,
  };
}

export function computeCashflowSeries(
  transactions: Transaction[],
  granularity: 'daily' | 'weekly' | 'monthly'
): CashflowBucket[] {
  const map = new Map<string, { label: string; income: number; expense: number }>();

  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  for (const tx of sorted) {
    let key = tx.date;
    let label = formatShortDate(tx.date);

    if (granularity === 'weekly') {
      const wk = getIsoWeekKey(tx.date);
      key = wk.key;
      label = wk.label;
    } else if (granularity === 'monthly') {
      key = tx.monthKey;
      label = tx.monthLabel;
    }

    const prev = map.get(key) || { label, income: 0, expense: 0 };
    if (tx.type === 'Pemasukan') prev.income += tx.amount;
    else prev.expense += tx.amount;
    map.set(key, prev);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => ({
      key,
      label: val.label,
      income: val.income,
      expense: val.expense,
      net: val.income - val.expense,
    }));
}

export interface CumulativeBalancePoint {
  date: string;
  label: string;
  cash: number;
  dana: number;
  mbanking: number;
  total: number;
}

export function computeCumulativeBalance(
  transactions: Transaction[]
): CumulativeBalancePoint[] {
  const byDate = new Map<
    string,
    { cashDelta: number; danaDelta: number; mbankingDelta: number; otherDelta: number }
  >();

  for (const tx of transactions) {
    const signed = tx.type === 'Pemasukan' ? tx.amount : -tx.amount;
    const prev = byDate.get(tx.date) || {
      cashDelta: 0,
      danaDelta: 0,
      mbankingDelta: 0,
      otherDelta: 0,
    };
    const m = tx.method.toLowerCase();
    if (m.includes('cash') || m.includes('tunai')) prev.cashDelta += signed;
    else if (m.includes('dana')) prev.danaDelta += signed;
    else if (m.includes('mbanking') || m.includes('qris') || m.includes('bank')) {
      prev.mbankingDelta += signed;
    } else {
      prev.otherDelta += signed;
    }
    byDate.set(tx.date, prev);
  }

  let cash = 0;
  let dana = 0;
  let mbanking = 0;
  let other = 0;

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => {
      cash += d.cashDelta;
      dana += d.danaDelta;
      mbanking += d.mbankingDelta;
      other += d.otherDelta;
      return {
        date,
        label: formatShortDate(date),
        cash,
        dana,
        mbanking,
        total: cash + dana + mbanking + other,
      };
    });
}

export interface MethodStats {
  method: string;
  income: number;
  expense: number;
  balance: number;
  count: number;
  usagePercent: number;
}

export function computeMethodStats(transactions: Transaction[]): MethodStats[] {
  const map = new Map<string, { income: number; expense: number; count: number }>();
  const totalCount = transactions.length;

  for (const tx of transactions) {
    const prev = map.get(tx.method) || { income: 0, expense: 0, count: 0 };
    if (tx.type === 'Pemasukan') prev.income += tx.amount;
    else prev.expense += tx.amount;
    prev.count++;
    map.set(tx.method, prev);
  }

  return Array.from(map.entries())
    .map(([method, val]) => ({
      method,
      income: val.income,
      expense: val.expense,
      balance: val.income - val.expense,
      count: val.count,
      usagePercent: totalCount > 0 ? (val.count / totalCount) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export interface CategoryMethodCrossRow {
  category: string;
  Cash: number;
  Dana: number;
  Lainnya: number;
  total: number;
}

export function computeCategoryMethodMatrix(
  transactions: Transaction[],
  type: 'Pengeluaran' | 'Pemasukan'
): CategoryMethodCrossRow[] {
  const map = new Map<string, { Cash: number; Dana: number; Lainnya: number }>();

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    const prev = map.get(tx.category) || { Cash: 0, Dana: 0, Lainnya: 0 };
    const m = tx.method.toLowerCase();
    if (m.includes('cash') || m.includes('tunai')) prev.Cash += tx.amount;
    else if (m.includes('dana')) prev.Dana += tx.amount;
    else prev.Lainnya += tx.amount;
    map.set(tx.category, prev);
  }

  return Array.from(map.entries())
    .map(([category, v]) => ({
      category,
      Cash: v.Cash,
      Dana: v.Dana,
      Lainnya: v.Lainnya,
      total: v.Cash + v.Dana + v.Lainnya,
    }))
    .sort((a, b) => b.total - a.total);
}

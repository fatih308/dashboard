import { Transaction } from '../types/finance';
import { formatShortDate } from './formatters';

export type ForecastTarget = 'expense' | 'income' | 'net';
export type ForecastMethod = 'sma' | 'ses' | 'both';

export interface DailySeriesPoint {
  date: string;
  label: string;
  value: number;
}

export interface ForecastPoint {
  date: string;
  label: string;
  actual: number | null;
  smaFitted: number | null;
  sesFitted: number | null;
  smaForecast: number | null;
  sesForecast: number | null;
  bandLow: number | null;
  bandHigh: number | null;
  isFuture: boolean;
}

export interface ForecastMetrics {
  mae: number;
  mape: number;
  rmse: number;
  next7DaysTotal: number;
  next30DaysTotal: number;
  dailyAvgProjected: number;
}

export interface ForecastResult {
  points: ForecastPoint[];
  smaMetrics: ForecastMetrics;
  sesMetrics: ForecastMetrics;
  dailyCount: number;
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function buildContinuousDailySeries(
  transactions: Transaction[],
  target: ForecastTarget
): DailySeriesPoint[] {
  if (transactions.length === 0) return [];

  const map = new Map<string, number>();
  let minDate = transactions[0].date;
  let maxDate = transactions[0].date;

  for (const tx of transactions) {
    if (tx.date < minDate) minDate = tx.date;
    if (tx.date > maxDate) maxDate = tx.date;

    let delta = 0;
    if (target === 'expense' && tx.type === 'Pengeluaran') delta = tx.amount;
    else if (target === 'income' && tx.type === 'Pemasukan') delta = tx.amount;
    else if (target === 'net') {
      delta = tx.type === 'Pemasukan' ? tx.amount : -tx.amount;
    }
    map.set(tx.date, (map.get(tx.date) || 0) + delta);
  }

  const series: DailySeriesPoint[] = [];
  let cursor = minDate;
  let safety = 0;
  while (cursor <= maxDate && safety < 1500) {
    series.push({
      date: cursor,
      label: formatShortDate(cursor),
      value: map.get(cursor) || 0,
    });
    cursor = addDaysIso(cursor, 1);
    safety++;
  }

  return series;
}

function computeAccuracy(
  actuals: number[],
  fitted: (number | null)[],
  dailyForecastValue: number,
  target: ForecastTarget
): ForecastMetrics {
  let absErrSum = 0;
  let sqErrSum = 0;
  let pctErrSum = 0;
  let evalCount = 0;
  let pctCount = 0;

  for (let i = 0; i < actuals.length; i++) {
    const f = fitted[i];
    if (f === null) continue;
    const err = Math.abs(actuals[i] - f);
    absErrSum += err;
    sqErrSum += err * err;
    evalCount++;
    if (Math.abs(actuals[i]) > 0) {
      pctErrSum += (err / Math.abs(actuals[i])) * 100;
      pctCount++;
    }
  }

  const mae = evalCount > 0 ? absErrSum / evalCount : 0;
  const rmse = evalCount > 0 ? Math.sqrt(sqErrSum / evalCount) : 0;
  const mape = pctCount > 0 ? Math.min(999, pctErrSum / pctCount) : 0;
  const projectedDaily = target === 'net' ? dailyForecastValue : Math.max(0, dailyForecastValue);

  return {
    mae,
    mape,
    rmse,
    next7DaysTotal: projectedDaily * 7,
    next30DaysTotal: projectedDaily * 30,
    dailyAvgProjected: projectedDaily,
  };
}

export function runForecastEngine(
  transactions: Transaction[],
  target: ForecastTarget,
  smaWindow: number,
  sesAlpha: number,
  horizonDays: number,
  activeModelForBand: ForecastMethod
): ForecastResult {
  const daily = buildContinuousDailySeries(transactions, target);
  if (daily.length === 0) {
    const emptyMetrics: ForecastMetrics = {
      mae: 0,
      mape: 0,
      rmse: 0,
      next7DaysTotal: 0,
      next30DaysTotal: 0,
      dailyAvgProjected: 0,
    };
    return {
      points: [],
      smaMetrics: emptyMetrics,
      sesMetrics: emptyMetrics,
      dailyCount: 0,
    };
  }

  const values = daily.map((d) => d.value);
  const n = Math.max(2, Math.min(smaWindow, values.length));
  const alpha = Math.max(0.05, Math.min(0.95, sesAlpha));

  // 1. Simple Moving Average (one-step-ahead fitted: average of previous N days)
  const smaFitted: (number | null)[] = values.map((_, idx) => {
    if (idx === 0) return values[0];
    const start = Math.max(0, idx - n);
    const slice = values.slice(start, idx);
    const sum = slice.reduce((acc, v) => acc + v, 0);
    return sum / slice.length;
  });

  const recentSlice = values.slice(-n);
  const smaNext =
    recentSlice.reduce((acc, v) => acc + v, 0) / Math.max(1, recentSlice.length);

  // 2. Single Exponential Smoothing (SES): F_t = alpha * Y_{t-1} + (1 - alpha) * F_{t-1}
  const sesFitted: (number | null)[] = [];
  let level = values[0];
  for (let i = 0; i < values.length; i++) {
    if (i === 0) {
      sesFitted.push(values[0]);
    } else {
      sesFitted.push(level);
    }
    level = alpha * values[i] + (1 - alpha) * level;
  }
  const sesNext = level;

  const smaMetrics = computeAccuracy(values, smaFitted, smaNext, target);
  const sesMetrics = computeAccuracy(values, sesFitted, sesNext, target);

  const chosenRmse =
    activeModelForBand === 'sma'
      ? smaMetrics.rmse
      : activeModelForBand === 'ses'
      ? sesMetrics.rmse
      : (smaMetrics.rmse + sesMetrics.rmse) / 2;

  const points: ForecastPoint[] = daily.map((d, idx) => ({
    date: d.date,
    label: d.label,
    actual: d.value,
    smaFitted: Math.round(smaFitted[idx] ?? 0),
    sesFitted: Math.round(sesFitted[idx] ?? 0),
    smaForecast: idx === daily.length - 1 ? Math.round(d.value) : null,
    sesForecast: idx === daily.length - 1 ? Math.round(d.value) : null,
    bandLow: idx === daily.length - 1 ? Math.round(d.value) : null,
    bandHigh: idx === daily.length - 1 ? Math.round(d.value) : null,
    isFuture: false,
  }));

  const lastDate = daily[daily.length - 1].date;
  const centerValue =
    activeModelForBand === 'sma'
      ? smaNext
      : activeModelForBand === 'ses'
      ? sesNext
      : (smaNext + sesNext) / 2;

  for (let step = 1; step <= horizonDays; step++) {
    const fDate = addDaysIso(lastDate, step);
    const spread = chosenRmse * Math.sqrt(step) * 0.45;
    const rawLow = centerValue - spread;
    const rawHigh = centerValue + spread;
    points.push({
      date: fDate,
      label: formatShortDate(fDate),
      actual: null,
      smaFitted: null,
      sesFitted: null,
      smaForecast: Math.round(target === 'net' ? smaNext : Math.max(0, smaNext)),
      sesForecast: Math.round(target === 'net' ? sesNext : Math.max(0, sesNext)),
      bandLow: Math.round(target === 'net' ? rawLow : Math.max(0, rawLow)),
      bandHigh: Math.round(target === 'net' ? rawHigh : Math.max(0, rawHigh)),
      isFuture: true,
    });
  }

  return {
    points,
    smaMetrics,
    sesMetrics,
    dailyCount: daily.length,
  };
}

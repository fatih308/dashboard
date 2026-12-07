import React, { useMemo, useState } from 'react';
import {
  Calculator,
  CalendarCheck,
  PiggyBank,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedNumber } from '../components/common/AnimatedNumber';
import { DarkGlassTooltip } from '../components/common/ChartTooltip';
import { useFinance } from '../context/FinanceContext';
import { computeCategoryBreakdown } from '../utils/analytics';
import {
  formatCompactIDR,
  formatIDR,
  formatShortDate,
} from '../utils/formatters';

export const SavingsForecastPage: React.FC = () => {
  const { transactions, globalKpi, savingsTarget, setSavingsTarget } =
    useFinance();

  // What-If Spending Cut Sliders (0% - 50% per top category)
  const topExpenseCategories = useMemo(
    () => computeCategoryBreakdown(transactions, 'Pengeluaran').slice(0, 5),
    [transactions]
  );

  const [cuts, setCuts] = useState<Record<string, number>>({});
  const [targetDaysInput, setTargetDaysInput] = useState<number>(45);

  const spanStats = useMemo(() => {
    if (transactions.length === 0) {
      return {
        spanDays: 30,
        lastDate: new Date().toISOString().slice(0, 10),
        avgDailyIncome: 0,
        avgDailyExpense: 0,
        avgDailyNet: 0,
      };
    }
    let minDate = transactions[0].date;
    let maxDate = transactions[0].date;
    for (const tx of transactions) {
      if (tx.date < minDate) minDate = tx.date;
      if (tx.date > maxDate) maxDate = tx.date;
    }
    const spanDays = Math.max(
      1,
      Math.round(
        (new Date(maxDate).getTime() - new Date(minDate).getTime()) /
          (1000 * 60 * 60 * 24)
      ) + 1
    );
    return {
      spanDays,
      lastDate: maxDate,
      avgDailyIncome: globalKpi.totalIncome / spanDays,
      avgDailyExpense: globalKpi.totalExpense / spanDays,
      avgDailyNet: globalKpi.netBalance / spanDays,
    };
  }, [transactions, globalKpi]);

  // Calculate extra daily savings from What-If sliders
  const extraSavedTotalHistorical = useMemo(() => {
    return topExpenseCategories.reduce((sum, cat) => {
      const pct = cuts[cat.category] || 0;
      return sum + (cat.amount * pct) / 100;
    }, 0);
  }, [topExpenseCategories, cuts]);

  const extraDailySavings = extraSavedTotalHistorical / spanStats.spanDays;
  const extraMonthlySavings = extraDailySavings * 30;
  const simulatedDailyNet = spanStats.avgDailyNet + extraDailySavings;

  const remainingToGoal = Math.max(0, savingsTarget - globalKpi.savingsAmount);

  const baselineDaysToGoal =
    remainingToGoal === 0
      ? 0
      : spanStats.avgDailyNet > 0
      ? Math.ceil(remainingToGoal / spanStats.avgDailyNet)
      : null;

  const simulatedDaysToGoal =
    remainingToGoal === 0
      ? 0
      : simulatedDailyNet > 0
      ? Math.ceil(remainingToGoal / simulatedDailyNet)
      : null;

  const daysSaved =
    baselineDaysToGoal !== null && simulatedDaysToGoal !== null
      ? Math.max(0, baselineDaysToGoal - simulatedDaysToGoal)
      : 0;

  const formatTargetDate = (daysAhead: number | null) => {
    if (daysAhead === null) return 'Belum tercapai (Surplus <= 0)';
    if (daysAhead === 0) return 'Sudah Tercapai!';
    const dt = new Date(spanStats.lastDate);
    dt.setDate(dt.getDate() + daysAhead);
    return dt.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // Adaptive Daily Spend Limit Calculator
  const adaptiveCalc = useMemo(() => {
    const days = Math.max(1, targetDaysInput);
    const requiredDailyNet = remainingToGoal / days;
    const maxDailySpend = spanStats.avgDailyIncome - requiredDailyNet;
    return {
      requiredDailyNet,
      maxDailySpend,
      isFeasible: maxDailySpend >= 0,
    };
  }, [remainingToGoal, targetDaysInput, spanStats.avgDailyIncome]);

  // Accumulation curve chart data
  const curveData = useMemo(() => {
    const horizon = Math.min(
      180,
      Math.max(
        30,
        (baselineDaysToGoal ?? 90) + 10
      )
    );
    const step = Math.max(1, Math.ceil(horizon / 18));
    const points: Array<{
      label: string;
      baseline: number;
      simulated: number;
    }> = [];

    const baseStart = globalKpi.savingsAmount;
    const baseDate = new Date(spanStats.lastDate);

    for (let d = 0; d <= horizon; d += step) {
      const dt = new Date(baseDate);
      dt.setDate(dt.getDate() + d);
      const iso = dt.toISOString().slice(0, 10);
      points.push({
        label: d === 0 ? 'Hari Ini' : formatShortDate(iso),
        baseline: Math.round(Math.max(0, baseStart + spanStats.avgDailyNet * d)),
        simulated: Math.round(Math.max(0, baseStart + simulatedDailyNet * d)),
      });
    }
    return points;
  }, [
    baselineDaysToGoal,
    globalKpi.savingsAmount,
    simulatedDailyNet,
    spanStats.avgDailyNet,
    spanStats.lastDate,
  ]);

  return (
    <div className="space-y-6">
      {/* Top Target Control + Projection Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Savings Target Card */}
        <div className="lg:col-span-5 glass-card print-surface rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-white print-text-dark">
                <Target className="w-4 h-4 text-emerald-400" />
                Kontrol Target Tabungan
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                {globalKpi.savingsPercent.toFixed(1)}% Tercapai
              </span>
            </div>

            <div className="flex items-baseline gap-2 mb-3">
              <span className="text-2xl font-extrabold text-emerald-400">
                <AnimatedNumber
                  value={globalKpi.savingsAmount}
                  formatter={formatIDR}
                />
              </span>
              <span className="text-xs text-slate-400 font-mono">
                / {formatIDR(savingsTarget)}
              </span>
            </div>

            <div className="h-3 w-full rounded-full bg-[#0B1211] border border-[#1E2E2B] overflow-hidden mb-4">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-300 transition-all duration-500"
                style={{ width: `${Math.min(100, globalKpi.savingsPercent)}%` }}
              />
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-[#1E2E2B]">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-medium text-slate-300">
                Ubah Target (Rp):
              </label>
              <input
                type="number"
                min={100000}
                step={100000}
                value={savingsTarget}
                onChange={(e) => setSavingsTarget(Number(e.target.value) || 100000)}
                className="w-40 px-3 py-1.5 rounded-xl bg-[#0B1211] border border-[#1E2E2B] focus:border-emerald-500 text-sm font-mono font-semibold text-white text-right focus:outline-none"
              />
            </div>

            <input
              type="range"
              min={500000}
              max={10000000}
              step={100000}
              value={Math.min(10000000, savingsTarget)}
              onChange={(e) => setSavingsTarget(Number(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />

            <div className="flex justify-between text-[10px] font-mono text-slate-500">
              <span>Rp 500rb</span>
              <span>Rp 5jt</span>
              <span>Rp 10jt</span>
            </div>
          </div>
        </div>

        {/* Projected Date & Speedup Stats */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-400">
                Estimasi Tercapai (Baseline)
              </span>
              <CalendarCheck className="w-4 h-4 text-sky-400" />
            </div>
            <p className="text-lg font-extrabold text-white print-text-dark">
              {formatTargetDate(baselineDaysToGoal)}
            </p>
            <p className="text-xs text-slate-400 mt-1.5">
              {baselineDaysToGoal !== null
                ? `${baselineDaysToGoal} hari lagi • Sisa ${formatIDR(remainingToGoal)}`
                : 'Naikkan pemasukan atau pangkas pengeluaran'}
            </p>
          </div>

          <div className="glass-card glass-card-hover print-surface rounded-2xl p-5 border-emerald-500/30">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-400">
                Estimasi Setelah Simulasi
              </span>
              <Zap className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-lg font-extrabold text-emerald-400">
              {formatTargetDate(simulatedDaysToGoal)}
            </p>
            <p className="text-xs text-slate-300 mt-1.5">
              {daysSaved > 0 ? (
                <span className="text-emerald-300 font-semibold">
                  {daysSaved} hari lebih cepat dari baseline!
                </span>
              ) : (
                'Geser slider What-If di bawah untuk simulasi'
              )}
            </p>
          </div>

          <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-400">
                Rata-rata Net Savings Historis
              </span>
              <PiggyBank className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-lg font-extrabold text-amber-400">
              {formatIDR(spanStats.avgDailyNet * 30)}
              <span className="text-xs font-normal text-slate-400"> /bln</span>
            </p>
            <p className="text-xs text-slate-400 mt-1.5">
              Setara {formatIDR(spanStats.avgDailyNet)} / hari
            </p>
          </div>

          <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-400">
                Ekstra Tabungan (What-If)
              </span>
              <Sparkles className="w-4 h-4 text-violet-400" />
            </div>
            <p className="text-lg font-extrabold text-violet-300">
              +{formatIDR(extraMonthlySavings)}
              <span className="text-xs font-normal text-slate-400"> /bln</span>
            </p>
            <p className="text-xs text-slate-400 mt-1.5">
              +{formatIDR(extraDailySavings)} / hari tambahan
            </p>
          </div>
        </div>
      </div>

      {/* Savings Accumulation Curve */}
      <div className="glass-card print-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-white print-text-dark">
              Kurva Proyeksi Akumulasi Tabungan Menuju Target
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Perbandingan lintasan tabungan normal (biru) vs skenario penghematan (emerald)
            </p>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            Garis Target: {formatIDR(savingsTarget)}
          </span>
        </div>

        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={curveData}
              margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
            >
              <defs>
                <linearGradient id="simSav" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="baseSav" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1E2E2B" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748B"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="#64748B"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => formatCompactIDR(v).replace('Rp ', '')}
              />
              <Tooltip
                content={<DarkGlassTooltip valueFormatter={(v) => formatIDR(v)} />}
              />
              <ReferenceLine
                y={savingsTarget}
                stroke="#FBBF24"
                strokeDasharray="5 5"
                strokeWidth={2}
                label={{
                  value: `Target ${formatCompactIDR(savingsTarget)}`,
                  position: 'insideTopRight',
                  fill: '#FBBF24',
                  fontSize: 11,
                }}
              />
              <Area
                type="monotone"
                dataKey="baseline"
                name="Lintasan Baseline"
                stroke="#38BDF8"
                strokeWidth={2}
                fill="url(#baseSav)"
              />
              <Area
                type="monotone"
                dataKey="simulated"
                name="Lintasan Simulasi What-If"
                stroke="#10B981"
                strokeWidth={2.5}
                fill="url(#simSav)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom 2 Columns: What-If Simulator + Adaptive Daily Budget Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* What-If Simulator */}
        <div className="lg:col-span-7 glass-card print-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white print-text-dark">
                Simulator Penghematan (&ldquo;What-If Analysis&rdquo;)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Simulasikan pemangkasan pengeluaran 0%–50% pada kategori utama
              </p>
            </div>
            {Object.values(cuts).some((v) => v > 0) && (
              <button
                onClick={() => setCuts({})}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                Reset Slider
              </button>
            )}
          </div>

          <div className="space-y-3.5">
            {topExpenseCategories.map((cat) => {
              const pct = cuts[cat.category] || 0;
              const monthlyBase = (cat.amount / spanStats.spanDays) * 30;
              const monthlySaved = (monthlyBase * pct) / 100;
              return (
                <div
                  key={cat.category}
                  className="p-3.5 rounded-xl bg-[#0F1716] border border-[#1E2E2B]"
                >
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-slate-200">
                      Pangkas <span className="text-emerald-400">{cat.category}</span>
                      <span className="text-slate-500 font-normal ml-1.5">
                        ({formatCompactIDR(monthlyBase)}/bln)
                      </span>
                    </span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-emerald-400 font-bold">
                        +{formatCompactIDR(monthlySaved)}/bln
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        -{pct}%
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={pct}
                    onChange={(e) =>
                      setCuts((prev) => ({
                        ...prev,
                        [cat.category]: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Adaptive Daily Spend Limit Calculator */}
        <div className="lg:col-span-5 glass-card print-surface rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                <Calculator className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white print-text-dark">
                  Kalkulator Batas Belanja Adaptif
                </h3>
                <p className="text-xs text-slate-400">
                  Tentukan tenggat hari agar target tercapai tepat waktu
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">
                  Ingin tercapai dalam:
                </span>
                <span className="font-mono font-bold text-amber-300 text-sm">
                  {targetDaysInput} Hari
                </span>
              </div>

              <input
                type="range"
                min={7}
                max={180}
                step={1}
                value={targetDaysInput}
                onChange={(e) => setTargetDaysInput(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />

              <div className="flex flex-wrap gap-1.5">
                {[14, 30, 45, 60, 90].map((d) => (
                  <button
                    key={d}
                    onClick={() => setTargetDaysInput(d)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors ${
                      targetDaysInput === d
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-[#0F1716] text-slate-400 border-[#1E2E2B] hover:text-white'
                    }`}
                  >
                    {d}h
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 p-4 rounded-2xl bg-[#0B1211] border border-[#1E2E2B] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Kekurangan Target Saat Ini</span>
              <span className="font-mono font-semibold text-slate-200">
                {formatIDR(remainingToGoal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Tabungan Wajib per Hari</span>
              <span className="font-mono font-semibold text-emerald-400">
                {formatIDR(adaptiveCalc.requiredDailyNet)}/hari
              </span>
            </div>
            <div className="pt-3 border-t border-[#1E2E2B]">
              <p className="text-xs text-slate-400 mb-1">
                Maksimal Belanja Harian yang Diizinkan:
              </p>
              <p
                className={`text-2xl font-extrabold font-mono ${
                  adaptiveCalc.isFeasible ? 'text-amber-400' : 'text-red-400'
                }`}
              >
                {adaptiveCalc.isFeasible
                  ? `${formatIDR(adaptiveCalc.maxDailySpend)} / hari`
                  : 'Butuh Pemasukan Tambahan'}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Berdasarkan rata-rata pemasukan historis{' '}
                <span className="font-mono text-slate-200">
                  {formatIDR(spanStats.avgDailyIncome)}/hari
                </span>
                .
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

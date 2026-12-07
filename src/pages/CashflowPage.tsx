import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownCircle,
  ArrowUpCircle,
  Flame,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedNumber } from '../components/common/AnimatedNumber';
import { DarkGlassTooltip } from '../components/common/ChartTooltip';
import { useFinance } from '../context/FinanceContext';
import {
  computeCashflowSeries,
  computeCumulativeBalance,
} from '../utils/analytics';
import { formatCompactIDR, formatIDR } from '../utils/formatters';

export const CashflowPage: React.FC = () => {
  const { filteredTransactions, kpi } = useFinance();
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  const cashflowSeries = useMemo(
    () => computeCashflowSeries(filteredTransactions, granularity),
    [filteredTransactions, granularity]
  );

  const cumulativeSeries = useMemo(
    () => computeCumulativeBalance(filteredTransactions),
    [filteredTransactions]
  );

  // Cashflow Metrics
  const metrics = useMemo(() => {
    if (filteredTransactions.length === 0) {
      return {
        avgDailyIncome: 0,
        avgDailyExpense: 0,
        peakExpenseDay: '-',
        peakExpenseAmount: 0,
        activeDays: 0,
      };
    }

    let minDate = filteredTransactions[0].date;
    let maxDate = filteredTransactions[0].date;
    const expenseByDay = new Map<string, { display: string; total: number }>();

    for (const tx of filteredTransactions) {
      if (tx.date < minDate) minDate = tx.date;
      if (tx.date > maxDate) maxDate = tx.date;
      if (tx.type === 'Pengeluaran') {
        const prev = expenseByDay.get(tx.date) || {
          display: tx.dateDisplay,
          total: 0,
        };
        prev.total += tx.amount;
        expenseByDay.set(tx.date, prev);
      }
    }

    const startMs = new Date(minDate).getTime();
    const endMs = new Date(maxDate).getTime();
    const spanDays = Math.max(
      1,
      Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1
    );

    let peakExpenseDay = '-';
    let peakExpenseAmount = 0;
    expenseByDay.forEach((val) => {
      if (val.total > peakExpenseAmount) {
        peakExpenseAmount = val.total;
        peakExpenseDay = val.display;
      }
    });

    return {
      avgDailyIncome: kpi.totalIncome / spanDays,
      avgDailyExpense: kpi.totalExpense / spanDays,
      peakExpenseDay,
      peakExpenseAmount,
      activeDays: spanDays,
    };
  }, [filteredTransactions, kpi.totalIncome, kpi.totalExpense]);

  return (
    <div className="space-y-6">
      {/* 4 Cashflow Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-400">
              Rata-rata Pemasukan Harian
            </span>
            <ArrowUpCircle className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-extrabold text-emerald-400">
            <AnimatedNumber value={metrics.avgDailyIncome} formatter={formatIDR} />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Rentang {metrics.activeDays} hari kalender
          </p>
        </div>

        <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-400">
              Daily Burn Rate (Keluar/Hari)
            </span>
            <ArrowDownCircle className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-xl font-extrabold text-red-400">
            <AnimatedNumber value={metrics.avgDailyExpense} formatter={formatIDR} />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Rata-rata konsumsi dana harian
          </p>
        </div>

        <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-400">
              Pengeluaran Harian Tertinggi
            </span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-extrabold text-amber-400">
            <AnimatedNumber value={metrics.peakExpenseAmount} formatter={formatIDR} />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Tanggal: <span className="text-slate-200 font-mono">{metrics.peakExpenseDay}</span>
          </p>
        </div>

        <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-400">
              Rasio Surplus (Savings Rate)
            </span>
            <TrendingUp className="w-4 h-4 text-sky-400" />
          </div>
          <div
            className={`text-xl font-extrabold ${
              kpi.savingsRate >= 0 ? 'text-sky-400' : 'text-red-400'
            }`}
          >
            <AnimatedNumber
              value={kpi.savingsRate}
              formatter={(v) => `${v.toFixed(1)}%`}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Surplus bersih: <span className="font-mono text-slate-200">{formatCompactIDR(kpi.netBalance)}</span>
          </p>
        </div>
      </div>

      {/* Composed Bar + Line Chart: Arus Kas Bersih */}
      <div className="glass-card print-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-white print-text-dark flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              Grafik Arus Kas Bersih (Pemasukan vs Pengeluaran &amp; Net Cashflow)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Batang hijau = Pemasukan, batang merah coral = Pengeluaran, garis biru = Net Surplus/Defisit
            </p>
          </div>

          {/* Granularity Toggle */}
          <div className="no-print inline-flex items-center p-1 rounded-xl bg-[#0B1211] border border-[#1E2E2B]">
            {(
              [
                { id: 'daily', label: 'Harian' },
                { id: 'weekly', label: 'Mingguan' },
                { id: 'monthly', label: 'Bulanan' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setGranularity(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  granularity === opt.id
                    ? 'bg-emerald-500 text-[#0B1211] shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={cashflowSeries}
              margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
            >
              <CartesianGrid stroke="#1E2E2B" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748B"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                minTickGap={18}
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
              <ReferenceLine y={0} stroke="#334155" strokeDasharray="4 4" />
              <Bar
                dataKey="income"
                name="Pemasukan"
                fill="#10B981"
                radius={[4, 4, 0, 0]}
                maxBarSize={26}
              />
              <Bar
                dataKey="expense"
                name="Pengeluaran"
                fill="#F87171"
                radius={[4, 4, 0, 0]}
                maxBarSize={26}
              />
              <Line
                type="monotone"
                dataKey="net"
                name="Net Cashflow"
                stroke="#38BDF8"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#38BDF8' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Multi-Area Chart: Pergerakan Saldo Kumulatif (Cash vs Dana) */}
      <div className="glass-card print-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-white print-text-dark">
              Pergerakan Saldo Kumulatif (Cash vs Dana)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Jejak likuiditas kronologis dompet digital (Dana) dan uang tunai (Cash)
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-sky-400 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
              Saldo Dana
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-400 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              Saldo Cash
            </span>
          </div>
        </div>

        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={cumulativeSeries}
              margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
            >
              <defs>
                <linearGradient id="danaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="cashFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FBBF24" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#FBBF24" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1E2E2B" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748B"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                minTickGap={22}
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
              <ReferenceLine y={0} stroke="#334155" strokeDasharray="4 4" />
              <Area
                type="monotone"
                dataKey="dana"
                name="Saldo Dana"
                stroke="#38BDF8"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#danaFill)"
              />
              <Area
                type="monotone"
                dataKey="cash"
                name="Saldo Cash"
                stroke="#FBBF24"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#cashFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

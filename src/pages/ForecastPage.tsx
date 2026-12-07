import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  CalendarClock,
  Cpu,
  Gauge,
  Sliders,
} from 'lucide-react';
import {
  Area,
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
import { formatCompactIDR, formatIDR } from '../utils/formatters';
import {
  ForecastMethod,
  ForecastTarget,
  runForecastEngine,
} from '../utils/forecasting';

export const ForecastPage: React.FC = () => {
  const { filteredTransactions } = useFinance();

  const [target, setTarget] = useState<ForecastTarget>('expense');
  const [method, setMethod] = useState<ForecastMethod>('both');
  const [horizonDays, setHorizonDays] = useState<7 | 14 | 30>(14);
  const [smaWindow, setSmaWindow] = useState<number>(7);
  const [sesAlpha, setSesAlpha] = useState<number>(0.35);

  const forecast = useMemo(
    () =>
      runForecastEngine(
        filteredTransactions,
        target,
        smaWindow,
        sesAlpha,
        horizonDays,
        method
      ),
    [filteredTransactions, target, smaWindow, sesAlpha, horizonDays, method]
  );

  const chartData = useMemo(
    () =>
      forecast.points.map((p) => ({
        ...p,
        confidenceBand:
          p.bandLow !== null && p.bandHigh !== null
            ? [p.bandLow, p.bandHigh]
            : null,
      })),
    [forecast.points]
  );

  // Find boundary date where future projection begins
  const firstFutureLabel = useMemo(() => {
    const firstFuture = forecast.points.find((p) => p.isFuture);
    return firstFuture?.label;
  }, [forecast.points]);

  const activeMetrics =
    method === 'ses' ? forecast.sesMetrics : forecast.smaMetrics;

  const targetTitleMap: Record<ForecastTarget, string> = {
    expense: 'Pengeluaran Harian',
    income: 'Pemasukan Harian',
    net: 'Arus Kas Bersih Harian',
  };

  return (
    <div className="space-y-6">
      {/* Control Panel */}
      <div className="glass-card print-surface rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white print-text-dark">
                Engine Forecasting Client-Side
              </h2>
              <p className="text-xs text-slate-400">
                Analisis {forecast.dailyCount} hari historis dengan SMA &amp; Single Exponential Smoothing
              </p>
            </div>
          </div>

          {/* Horizon Selector */}
          <div className="no-print flex items-center gap-2">
            <span className="text-xs text-slate-400">Horizon:</span>
            <div className="inline-flex p-1 rounded-xl bg-[#0B1211] border border-[#1E2E2B]">
              {([7, 14, 30] as const).map((h) => (
                <button
                  key={h}
                  onClick={() => setHorizonDays(h)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    horizonDays === h
                      ? 'bg-emerald-500 text-[#0B1211]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {h} Hari
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Target & Model Selectors + Parameter Sliders */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-[#1E2E2B]">
          {/* Target & Mode */}
          <div className="lg:col-span-5 space-y-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Target Analisis
              </label>
              <div className="grid grid-cols-3 gap-1.5 bg-[#0B1211] p-1 rounded-xl border border-[#1E2E2B]">
                {(
                  [
                    { id: 'expense', label: 'Pengeluaran' },
                    { id: 'income', label: 'Pemasukan' },
                    { id: 'net', label: 'Net Cashflow' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTarget(t.id)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      target === t.id
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Mode Algoritma Tampilan
              </label>
              <div className="grid grid-cols-3 gap-1.5 bg-[#0B1211] p-1 rounded-xl border border-[#1E2E2B]">
                {(
                  [
                    { id: 'sma', label: 'SMA Saja' },
                    { id: 'ses', label: 'SES Saja' },
                    { id: 'both', label: 'SMA vs SES' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMethod(m.id)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      method === m.id
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-[#0F1716] border border-[#1E2E2B] flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  Window SMA (N)
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-xs font-mono font-bold text-amber-300">
                  {smaWindow} Hari
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={14}
                step={1}
                value={smaWindow}
                onChange={(e) => setSmaWindow(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                <span>N=3 (Responsif)</span>
                <span>N=14 (Halus)</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0F1716] border border-[#1E2E2B] flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  Smoothing Alpha SES (&alpha;)
                </span>
                <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-xs font-mono font-bold text-sky-300">
                  &alpha; = {sesAlpha.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={sesAlpha}
                onChange={(e) => setSesAlpha(Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                <span>0.1 (Stabil)</span>
                <span>0.9 (Adaptif)</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Accuracy & Projection Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">
              MAE (Mean Absolute Error)
            </span>
            <Gauge className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-extrabold text-white print-text-dark">
            <AnimatedNumber value={activeMetrics.mae} formatter={formatIDR} />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            {method === 'both'
              ? `SMA: ${formatCompactIDR(forecast.smaMetrics.mae)} • SES: ${formatCompactIDR(forecast.sesMetrics.mae)}`
              : `Rata-rata deviasi harian model ${method.toUpperCase()}`}
          </p>
        </div>

        <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">
              MAPE (Persentase Error)
            </span>
            <Award className="w-4 h-4 text-violet-400" />
          </div>
          <div className="text-xl font-extrabold text-violet-300">
            <AnimatedNumber
              value={activeMetrics.mape}
              formatter={(v) => `${v.toFixed(1)}%`}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            {method === 'both'
              ? `SMA: ${forecast.smaMetrics.mape.toFixed(1)}% • SES: ${forecast.sesMetrics.mape.toFixed(1)}%`
              : 'Evaluasi pada hari bertransaksi aktif'}
          </p>
        </div>

        <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">
              Estimasi 7 Hari Ke Depan
            </span>
            <CalendarClock className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-xl font-extrabold text-sky-400">
            <AnimatedNumber
              value={activeMetrics.next7DaysTotal}
              formatter={formatIDR}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Proyeksi {targetTitleMap[target]} minggu depan
          </p>
        </div>

        <div className="glass-card glass-card-hover print-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">
              Estimasi 30 Hari (1 Bulan)
            </span>
            <CalendarClock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-extrabold text-amber-400">
            <AnimatedNumber
              value={activeMetrics.next30DaysTotal}
              formatter={formatIDR}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Rata-rata harian: {formatCompactIDR(activeMetrics.dailyAvgProjected)}/hari
          </p>
        </div>
      </div>

      {/* Main Forecast Chart */}
      <div className="glass-card print-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-white print-text-dark">
              Visualisasi Historis, Fitted Model &amp; Proyeksi {horizonDays} Hari ({targetTitleMap[target]})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Area berbayang di kanan menunjukkan confidence band proyeksi masa depan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <span className="w-3 h-0.5 bg-emerald-400" />
              Aktual
            </span>
            {(method === 'sma' || method === 'both') && (
              <span className="inline-flex items-center gap-1.5 text-amber-400">
                <span className="w-3 h-0.5 bg-amber-400" />
                SMA (N={smaWindow})
              </span>
            )}
            {(method === 'ses' || method === 'both') && (
              <span className="inline-flex items-center gap-1.5 text-sky-400">
                <span className="w-3 h-0.5 bg-sky-400" />
                SES (&alpha;={sesAlpha.toFixed(2)})
              </span>
            )}
          </div>
        </div>

        <div className="h-80 select-none">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
            >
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
                content={
                  <DarkGlassTooltip
                    valueFormatter={(val) =>
                      Array.isArray(val)
                        ? `${formatCompactIDR(val[0])} – ${formatCompactIDR(val[1])}`
                        : formatIDR(val)
                    }
                  />
                }
              />
              {firstFutureLabel && (
                <ReferenceLine
                  x={firstFutureLabel}
                  stroke="#10B981"
                  strokeDasharray="4 4"
                  label={{
                    value: 'Mulai Proyeksi',
                    position: 'top',
                    fill: '#34D399',
                    fontSize: 11,
                  }}
                />
              )}

              {/* Confidence Band */}
              <Area
                type="monotone"
                dataKey="confidenceBand"
                name="Confidence Band"
                stroke="none"
                fill="#10B981"
                fillOpacity={0.14}
                connectNulls
              />

              {/* Actual Series */}
              <Line
                type="monotone"
                dataKey="actual"
                name="Data Aktual"
                stroke="#10B981"
                strokeWidth={2}
                dot={false}
                connectNulls={false}
              />

              {/* SMA Fitted & Forecast */}
              {(method === 'sma' || method === 'both') && (
                <>
                  <Line
                    type="monotone"
                    dataKey="smaFitted"
                    name="Fitted SMA"
                    stroke="#FBBF24"
                    strokeWidth={1.8}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="smaForecast"
                    name="Proyeksi SMA"
                    stroke="#FBBF24"
                    strokeWidth={2.6}
                    strokeDasharray="6 4"
                    dot={false}
                  />
                </>
              )}

              {/* SES Fitted & Forecast */}
              {(method === 'ses' || method === 'both') && (
                <>
                  <Line
                    type="monotone"
                    dataKey="sesFitted"
                    name="Fitted SES"
                    stroke="#38BDF8"
                    strokeWidth={1.8}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="sesForecast"
                    name="Proyeksi SES"
                    stroke="#38BDF8"
                    strokeWidth={2.6}
                    strokeDasharray="6 4"
                    dot={false}
                  />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

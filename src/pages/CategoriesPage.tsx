import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Filter,
  Landmark,
  Layers,
  Smartphone,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DarkGlassTooltip } from '../components/common/ChartTooltip';
import { useFinance } from '../context/FinanceContext';
import {
  computeCategoryBreakdown,
  computeCategoryMethodMatrix,
  computeMethodStats,
} from '../utils/analytics';
import {
  formatCompactIDR,
  formatIDR,
  getCategoryColor,
  getMethodColor,
} from '../utils/formatters';

export const CategoriesPage: React.FC = () => {
  const { filteredTransactions } = useFinance();
  const [analysisType, setAnalysisType] = useState<'Pengeluaran' | 'Pemasukan'>(
    'Pengeluaran'
  );
  const [crossCategory, setCrossCategory] = useState<string | null>(null);
  const [crossMethod, setCrossMethod] = useState<string | null>(null);

  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(filteredTransactions, analysisType),
    [filteredTransactions, analysisType]
  );

  const methodStats = useMemo(
    () => computeMethodStats(filteredTransactions),
    [filteredTransactions]
  );

  const matrixData = useMemo(
    () => computeCategoryMethodMatrix(filteredTransactions, analysisType),
    [filteredTransactions, analysisType]
  );

  const crossFilteredList = useMemo(() => {
    return filteredTransactions
      .filter((tx) => {
        if (tx.type !== analysisType) return false;
        if (crossCategory && tx.category !== crossCategory) return false;
        if (crossMethod && tx.method !== crossMethod) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredTransactions, analysisType, crossCategory, crossMethod]);

  const getMethodIcon = (method: string) => {
    const m = method.toLowerCase();
    if (m.includes('dana')) return <Smartphone className="w-4 h-4 text-sky-400" />;
    if (m.includes('cash')) return <Banknote className="w-4 h-4 text-amber-400" />;
    return <Landmark className="w-4 h-4 text-emerald-400" />;
  };

  return (
    <div className="space-y-6">
      {/* Top Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white print-text-dark">
            Mode Analisis: <span className="text-emerald-400">{analysisType}</span>
          </h2>
          <p className="text-xs text-slate-400">
            Klik kategori atau metode bayar pada kartu/grafik untuk cross-filter daftar transaksi di bawah
          </p>
        </div>

        <div className="no-print inline-flex items-center p-1 rounded-xl bg-[#131D1C] border border-[#1E2E2B]">
          {(['Pengeluaran', 'Pemasukan'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => {
                setAnalysisType(mode);
                setCrossCategory(null);
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                analysisType === mode
                  ? mode === 'Pengeluaran'
                    ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Payment Method Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {methodStats.map((m) => {
          const isSelected = crossMethod === m.method;
          const accentColor = getMethodColor(m.method);
          return (
            <button
              key={m.method}
              onClick={() =>
                setCrossMethod((prev) => (prev === m.method ? null : m.method))
              }
              className={`text-left glass-card glass-card-hover print-surface rounded-2xl p-5 transition-all cursor-pointer ${
                isSelected ? 'ring-2 ring-emerald-400 border-emerald-400/50' : ''
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#0F1716] border border-[#1E2E2B]">
                    {getMethodIcon(m.method)}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white print-text-dark">
                      {m.method}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {m.count} transaksi ({m.usagePercent.toFixed(1)}%)
                    </p>
                  </div>
                </div>
                <span
                  className="text-xs font-mono font-bold px-2 py-0.5 rounded-full border"
                  style={{
                    color: accentColor,
                    borderColor: `${accentColor}44`,
                    backgroundColor: `${accentColor}15`,
                  }}
                >
                  {formatCompactIDR(m.balance)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#1E2E2B] text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Masuk</span>
                  <span className="font-mono font-semibold text-emerald-400">
                    {formatIDR(m.income)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-[11px]">Keluar</span>
                  <span className="font-mono font-semibold text-red-400">
                    {formatIDR(m.expense)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Category Horizontal Bar + Stacked Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category Horizontal Bar Chart & Metrics */}
        <div className="lg:col-span-6 glass-card print-surface rounded-2xl p-5 flex flex-col">
          <h3 className="text-base font-bold text-white print-text-dark mb-1">
            Distribusi {analysisType} per Kategori
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Klik batang kategori untuk memfilter transaksi di bawah
          </p>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryBreakdown}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 16, bottom: 4 }}
                onClick={(state) => {
                  const idx = state?.activeTooltipIndex;
                  if (idx !== undefined && categoryBreakdown[idx]) {
                    const cat = categoryBreakdown[idx].category;
                    setCrossCategory((prev) => (prev === cat ? null : cat));
                  }
                }}
              >
                <CartesianGrid
                  stroke="#1E2E2B"
                  strokeDasharray="3 3"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  stroke="#64748B"
                  fontSize={11}
                  tickFormatter={(v) => formatCompactIDR(v).replace('Rp ', '')}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  stroke="#CBD5E1"
                  fontSize={12}
                  width={95}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  content={
                    <DarkGlassTooltip valueFormatter={(v) => formatIDR(v)} />
                  }
                />
                <Bar
                  dataKey="amount"
                  name={analysisType}
                  radius={[0, 6, 6, 0]}
                  maxBarSize={24}
                  className="cursor-pointer"
                >
                  {categoryBreakdown.map((item, idx) => (
                    <Cell
                      key={item.category}
                      fill={getCategoryColor(item.category, idx)}
                      opacity={
                        !crossCategory || crossCategory === item.category
                          ? 1
                          : 0.35
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Detail Table inside Panel */}
          <div className="mt-4 pt-3 border-t border-[#1E2E2B] space-y-2 max-h-56 overflow-y-auto pr-1">
            {categoryBreakdown.map((c, idx) => (
              <button
                key={c.category}
                onClick={() =>
                  setCrossCategory((prev) =>
                    prev === c.category ? null : c.category
                  )
                }
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-all ${
                  crossCategory === c.category
                    ? 'bg-emerald-500/15 border-emerald-500/40'
                    : 'bg-[#0F1716]/70 border-transparent hover:border-[#1E2E2B]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: getCategoryColor(c.category, idx) }}
                  />
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {c.category}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {c.count}x • Rata-rata {formatCompactIDR(c.avgAmount)}
                    </p>
                  </div>
                </div>
                <div className="text-right font-mono">
                  <p className="text-xs font-bold text-slate-100">
                    {formatIDR(c.amount)}
                  </p>
                  <p className="text-[11px] text-emerald-400">
                    {c.percent.toFixed(1)}%
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Matriks Silang Kategori x Metode Bayar (Stacked Bar Chart) */}
        <div className="lg:col-span-6 glass-card print-surface rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-base font-bold text-white print-text-dark flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-400" />
              Matriks Silang Kategori × Metode Bayar
            </h3>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Perbandingan dominasi Cash vs Dana pada setiap kategori {analysisType.toLowerCase()}
          </p>

          <div className="flex-1 min-h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={matrixData}
                margin={{ top: 8, right: 16, left: 4, bottom: 16 }}
              >
                <CartesianGrid
                  stroke="#1E2E2B"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="category"
                  stroke="#64748B"
                  fontSize={11}
                  interval={0}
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
                  content={
                    <DarkGlassTooltip valueFormatter={(v) => formatIDR(v)} />
                  }
                />
                <Bar
                  dataKey="Cash"
                  stackId="method"
                  fill="#FBBF24"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={38}
                />
                <Bar
                  dataKey="Dana"
                  stackId="method"
                  fill="#38BDF8"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={38}
                />
                <Bar
                  dataKey="Lainnya"
                  stackId="method"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-center gap-5 pt-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-amber-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              Cash
            </span>
            <span className="inline-flex items-center gap-1.5 text-sky-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-400" />
              Dana
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
              mBanking / Lainnya
            </span>
          </div>
        </div>
      </div>

      {/* Cross-Filtered Transaction List */}
      <div className="glass-card print-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white print-text-dark">
              Daftar Transaksi Terkait ({crossFilteredList.length})
            </h3>
            {crossCategory && (
              <button
                onClick={() => setCrossCategory(null)}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-300"
              >
                {crossCategory}
                <X className="w-3 h-3" />
              </button>
            )}
            {crossMethod && (
              <button
                onClick={() => setCrossMethod(null)}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/40 text-xs text-sky-300"
              >
                {crossMethod}
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {(crossCategory || crossMethod) && (
            <button
              onClick={() => {
                setCrossCategory(null);
                setCrossMethod(null);
              }}
              className="text-xs font-semibold text-slate-400 hover:text-white"
            >
              Reset Cross-Filter
            </button>
          )}
        </div>

        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#131D1C] text-slate-400 border-b border-[#1E2E2B]">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                <th className="py-2.5 px-3 font-semibold">Kategori</th>
                <th className="py-2.5 px-3 font-semibold">Metode</th>
                <th className="py-2.5 px-3 font-semibold">Keterangan</th>
                <th className="py-2.5 px-3 font-semibold text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2E2B]/60">
              {crossFilteredList.slice(0, 60).map((tx) => (
                <tr key={tx.id} className="hover:bg-[#162220]/60 transition-colors">
                  <td className="py-2.5 px-3 font-mono text-slate-300 whitespace-nowrap">
                    {tx.dateDisplay}
                  </td>
                  <td className="py-2.5 px-3 text-slate-200 font-medium">
                    {tx.category}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-medium border"
                      style={{
                        color: getMethodColor(tx.method),
                        borderColor: `${getMethodColor(tx.method)}44`,
                        backgroundColor: `${getMethodColor(tx.method)}14`,
                      }}
                    >
                      {tx.method}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">{tx.description}</td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap ${
                      tx.type === 'Pemasukan' ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {formatIDR(tx.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

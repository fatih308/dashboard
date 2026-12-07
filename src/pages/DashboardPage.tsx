import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Landmark,
  PiggyBank,
  Settings2,
  SlidersHorizontal,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedNumber } from '../components/common/AnimatedNumber';
import { DarkGlassTooltip } from '../components/common/ChartTooltip';
import { useFinance } from '../context/FinanceContext';
import {
  computeBudgetComparison,
  computeCategoryBreakdown,
  computeMonthlyTrend,
} from '../utils/analytics';
import {
  formatCompactIDR,
  formatIDR,
  getCategoryColor,
} from '../utils/formatters';

export const DashboardPage: React.FC = () => {
  const {
    filteredTransactions,
    transactions,
    kpi,
    savingsTarget,
    filters,
    setFilters,
    setActiveTab,
    budgets,
    setBudgets,
    availableCategories,
    syncStatus,
    pushToast,
  } = useFinance();

  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [draftBudgets, setDraftBudgets] = useState<Record<string, number>>({});

  // Top 5 categories + Lainnya
  const donutData = useMemo(() => {
    const all = computeCategoryBreakdown(filteredTransactions, 'Pengeluaran');
    if (all.length <= 5) {
      return all.map((item, idx) => ({
        ...item,
        color: getCategoryColor(item.category, idx),
      }));
    }
    const top5 = all.slice(0, 5).map((item, idx) => ({
      ...item,
      color: getCategoryColor(item.category, idx),
    }));
    const rest = all.slice(5);
    const restAmount = rest.reduce((s, x) => s + x.amount, 0);
    const restPercent = rest.reduce((s, x) => s + x.percent, 0);
    const restCount = rest.reduce((s, x) => s + x.count, 0);
    top5.push({
      category: 'Lainnya',
      amount: restAmount,
      percent: restPercent,
      count: restCount,
      avgAmount: restCount > 0 ? restAmount / restCount : 0,
      color: '#94A3B8',
    });
    return top5;
  }, [filteredTransactions]);

  // Monthly Trend (respects category/method filters, shows across months when ALL is selected or highlights active month)
  const monthlyTrend = useMemo(() => {
    const base = transactions.filter((tx) => {
      if (filters.category !== 'ALL' && tx.category !== filters.category)
        return false;
      if (filters.method !== 'ALL' && tx.method !== filters.method) return false;
      return true;
    });
    return computeMonthlyTrend(base);
  }, [transactions, filters.category, filters.method]);

  const activeMonthCount = useMemo(() => {
    if (filters.month !== 'ALL') return 1;
    const uniqueMonths = new Set(filteredTransactions.map((t) => t.monthKey));
    return Math.max(1, uniqueMonths.size);
  }, [filteredTransactions, filters.month]);

  const budgetComparison = useMemo(
    () =>
      computeBudgetComparison(
        filteredTransactions,
        budgets,
        activeMonthCount
      ),
    [filteredTransactions, budgets, activeMonthCount]
  );

  const toggleMethodFilter = (methodName: string) => {
    setFilters((prev) => ({
      ...prev,
      method: prev.method === methodName ? 'ALL' : methodName,
    }));
    pushToast({
      variant: 'info',
      title:
        filters.method === methodName
          ? `Filter Metode ${methodName} Dihapus`
          : `Menyorot Transaksi ${methodName}`,
      description: 'Seluruh KPI & grafik disesuaikan secara real-time.',
    });
  };

  const toggleCategoryDrilldown = (cat: string) => {
    if (cat === 'Lainnya') return;
    setFilters((prev) => ({
      ...prev,
      category: prev.category === cat ? 'ALL' : cat,
    }));
  };

  const openBudgetEditor = () => {
    const seed: Record<string, number> = { ...budgets };
    availableCategories.forEach((c) => {
      if (seed[c] === undefined && c !== 'Job' && c !== 'Uang Harian') {
        seed[c] = 300000;
      }
    });
    setDraftBudgets(seed);
    setBudgetModalOpen(true);
  };

  const saveBudgets = () => {
    setBudgets(draftBudgets);
    setBudgetModalOpen(false);
    pushToast({
      variant: 'success',
      title: 'Anggaran Bulanan Diperbarui',
      description: 'Grafik Anggaran vs Realisasi langsung disesuaikan.',
    });
  };

  const isLoadingSkeleton =
    syncStatus === 'syncing' && transactions.length === 0;

  if (isLoadingSkeleton) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-[#131D1C] border border-[#1E2E2B]"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 h-80 rounded-2xl bg-[#131D1C] border border-[#1E2E2B]" />
          <div className="lg:col-span-7 h-80 rounded-2xl bg-[#131D1C] border border-[#1E2E2B]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Row 1 & Row 2: 8 KPI Cards (2 x 4) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. Total Pendapatan */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.02 }}
          onClick={() => setActiveTab('cashflow')}
          className="glass-card glass-card-hover print-surface rounded-2xl p-5 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-400">
              Total Pendapatan
            </span>
            <span className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold text-emerald-400 tracking-tight">
            <AnimatedNumber value={kpi.totalIncome} formatter={formatIDR} />
          </div>
          <p className="text-xs text-slate-400 mt-2 flex items-center justify-between">
            <span>{kpi.incomeCount} transaksi masuk</span>
            <span className="text-emerald-400/90 font-medium">Arus Kas →</span>
          </p>
        </motion.div>

        {/* 2. Total Pengeluaran */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          onClick={() => setActiveTab('categories')}
          className="glass-card glass-card-hover print-surface rounded-2xl p-5 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-400">
              Total Pengeluaran
            </span>
            <span className="p-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400">
              <ArrowDownRight className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold text-red-400 tracking-tight">
            <AnimatedNumber value={kpi.totalExpense} formatter={formatIDR} />
          </div>
          <p className="text-xs text-slate-400 mt-2 flex items-center justify-between">
            <span>{kpi.expenseCount} transaksi keluar</span>
            <span className="text-red-400/90 font-medium">Kategori →</span>
          </p>
        </motion.div>

        {/* 3. Saldo Akhir */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          onClick={() => setActiveTab('history')}
          className="glass-card glass-card-hover print-surface rounded-2xl p-5 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-400">
              Saldo Akhir
            </span>
            <span className="p-2 rounded-xl bg-white/10 border border-white/15 text-white">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`text-2xl font-extrabold tracking-tight ${
              kpi.netBalance >= 0 ? 'text-white print-text-dark' : 'text-red-400'
            }`}
          >
            <AnimatedNumber value={kpi.netBalance} formatter={formatIDR} />
          </div>
          <p className="text-xs text-slate-400 mt-2 flex items-center justify-between">
            <span>Akumulasi seluruh metode</span>
            <span className="font-mono text-emerald-400">
              SR {kpi.savingsRate.toFixed(1)}%
            </span>
          </p>
        </motion.div>

        {/* 4. Total Tabungan */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.11 }}
          onClick={() => setActiveTab('savings')}
          className="glass-card glass-card-hover print-surface rounded-2xl p-5 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-400">
              Total Tabungan
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <PiggyBank className="w-3 h-3" />
              {kpi.savingsPercent.toFixed(1)}%
            </span>
          </div>
          <div className="text-2xl font-extrabold text-white print-text-dark tracking-tight">
            <AnimatedNumber value={kpi.savingsAmount} formatter={formatIDR} />
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-[#0B1211] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-500"
                style={{ width: `${Math.min(100, kpi.savingsPercent)}%` }}
              />
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              /{formatCompactIDR(savingsTarget)}
            </span>
          </div>
        </motion.div>

        {/* 5. Saldo Dana (Interactive filter) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.14 }}
          onClick={() => toggleMethodFilter('Dana')}
          className={`glass-card glass-card-hover print-surface rounded-2xl p-5 cursor-pointer transition-all ${
            filters.method === 'Dana'
              ? 'ring-2 ring-sky-400 border-sky-400/60 bg-sky-500/10'
              : ''
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-400">
              Saldo Dana
            </span>
            <span className="p-2 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400">
              <Smartphone className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold text-sky-400 tracking-tight">
            <AnimatedNumber value={kpi.danaBalance} formatter={formatIDR} />
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {filters.method === 'Dana'
              ? 'Filter aktif • Klik untuk reset'
              : 'Klik untuk filter transaksi Dana'}
          </p>
        </motion.div>

        {/* 6. Saldo Cash (Interactive filter) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.17 }}
          onClick={() => toggleMethodFilter('Cash')}
          className={`glass-card glass-card-hover print-surface rounded-2xl p-5 cursor-pointer transition-all ${
            filters.method === 'Cash'
              ? 'ring-2 ring-amber-400 border-amber-400/60 bg-amber-500/10'
              : ''
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-400">
              Saldo Cash
            </span>
            <span className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
              <Banknote className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold text-amber-400 tracking-tight">
            <AnimatedNumber value={kpi.cashBalance} formatter={formatIDR} />
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {filters.method === 'Cash'
              ? 'Filter aktif • Klik untuk reset'
              : 'Klik untuk filter transaksi Cash'}
          </p>
        </motion.div>

        {/* 7. Saldo mBanking */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          onClick={() => toggleMethodFilter('mBanking')}
          className={`glass-card glass-card-hover print-surface rounded-2xl p-5 cursor-pointer transition-all ${
            filters.method === 'mBanking'
              ? 'ring-2 ring-emerald-400 border-emerald-400/60 bg-emerald-500/10'
              : ''
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-400">
              Saldo mBanking
            </span>
            <span className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Landmark className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold text-emerald-400 tracking-tight">
            <AnimatedNumber value={kpi.mbankingBalance} formatter={formatIDR} />
          </div>
          <p className="text-xs text-slate-400 mt-2">
            Otomatis dari mBanking / QRIS
          </p>
        </motion.div>

        {/* 8. Utang & Cicilan */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.23 }}
          onClick={() => setActiveTab('history')}
          className="glass-card glass-card-hover print-surface rounded-2xl p-5 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-400">
              Utang &amp; Cicilan
            </span>
            <span className="p-2 rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-400">
              <CreditCard className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold text-slate-100 print-text-dark tracking-tight">
            <AnimatedNumber value={kpi.debtAmount} formatter={formatIDR} />
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {kpi.debtAmount === 0
              ? 'Bebas catatan utang/cicilan'
              : 'Tercatat di kategori Utang/Cicilan'}
          </p>
        </motion.div>
      </div>

      {/* Row Visualisasi Utama (2 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Donut Chart: Pengeluaran Berdasarkan Kategori */}
        <div className="lg:col-span-5 glass-card print-surface rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white print-text-dark">
                Pengeluaran Berdasarkan Kategori
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Klik segmen atau legenda untuk drill-down kategori
              </p>
            </div>
            {filters.category !== 'ALL' && (
              <button
                onClick={() =>
                  setFilters((prev) => ({ ...prev, category: 'ALL' }))
                }
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                Reset
              </button>
            )}
          </div>

          {donutData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-16 text-sm text-slate-500">
              Belum ada data pengeluaran untuk filter ini.
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
              <div className="sm:col-span-6 h-56 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={3}
                      stroke="none"
                      onClick={(entry) =>
                        toggleCategoryDrilldown(entry.category)
                      }
                      className="cursor-pointer outline-none"
                    >
                      {donutData.map((item) => (
                        <Cell
                          key={item.category}
                          fill={item.color}
                          opacity={
                            filters.category === 'ALL' ||
                            filters.category === item.category
                              ? 1
                              : 0.35
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      content={
                        <DarkGlassTooltip
                          valueFormatter={(val) => formatIDR(val)}
                        />
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">
                    Total Keluar
                  </span>
                  <span className="text-sm font-mono font-bold text-white">
                    {formatCompactIDR(kpi.totalExpense)}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-6 space-y-2">
                {donutData.map((item) => {
                  const isSelected = filters.category === item.category;
                  return (
                    <button
                      key={item.category}
                      onClick={() => toggleCategoryDrilldown(item.category)}
                      className={`w-full flex items-center justify-between p-2 rounded-xl text-left transition-all border ${
                        isSelected
                          ? 'bg-emerald-500/15 border-emerald-500/40'
                          : 'bg-[#0F1716]/60 border-transparent hover:border-[#1E2E2B]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-xs font-medium text-slate-200 truncate">
                          {item.category}
                        </span>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <p className="text-xs font-mono font-semibold text-white">
                          {formatCompactIDR(item.amount)}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400">
                          {item.percent.toFixed(1)}%
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Dual Smooth Line Chart: Tren Pendapatan & Pengeluaran Bulanan */}
        <div className="lg:col-span-7 glass-card print-surface rounded-2xl p-5 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-white print-text-dark">
                Tren Pendapatan &amp; Pengeluaran Bulanan
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Kurva perbandingan arus masuk vs keluar per bulan
              </p>
            </div>

            {/* Summary Pills Top-Right */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-mono font-semibold text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Pendapatan: {formatCompactIDR(kpi.totalIncome)}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-[11px] font-mono font-semibold text-sky-400">
                <span className="w-2 h-2 rounded-full bg-sky-400" />
                Pengeluaran: {formatCompactIDR(kpi.totalExpense)}
              </span>
            </div>
          </div>

          <div className="flex-1 h-64 min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={monthlyTrend}
                margin={{ top: 10, right: 28, left: 4, bottom: 4 }}
                onClick={(state) => {
                  const idx = state?.activeTooltipIndex;
                  if (idx !== undefined && monthlyTrend[idx]) {
                    const clickedKey = monthlyTrend[idx].monthKey;
                    setFilters((prev) => ({
                      ...prev,
                      month: prev.month === clickedKey ? 'ALL' : clickedKey,
                    }));
                  }
                }}
              >
                <CartesianGrid
                  stroke="#1E2E2B"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="monthLabel"
                  stroke="#64748B"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  padding={{ left: 16, right: 20 }}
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
                      valueFormatter={(val) => formatIDR(val)}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="income"
                  name="Pendapatan"
                  stroke="#10B981"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#0B1211', stroke: '#10B981', strokeWidth: 2.5 }}
                  activeDot={{ r: 7, fill: '#34D399' }}
                />
                <Line
                  type="monotone"
                  dataKey="expense"
                  name="Pengeluaran"
                  stroke="#38BDF8"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#0B1211', stroke: '#38BDF8', strokeWidth: 2.5 }}
                  activeDot={{ r: 7, fill: '#7DD3FC' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Tip: Klik titik bulan pada grafik untuk memfilter dashboard ke bulan tersebut.
          </p>
        </div>
      </div>

      {/* Row Visualisasi Bawah: Perbandingan Anggaran vs Realisasi */}
      <div className="glass-card print-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-white print-text-dark">
              Perbandingan Anggaran vs Realisasi
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Batas anggaran disesuaikan otomatis untuk{' '}
              <span className="text-emerald-400 font-semibold">
                {activeMonthCount} bulan
              </span>{' '}
              terpilih • Merah = Over Budget, Kuning = Mendekati Batas (&ge;80%)
            </p>
          </div>

          <button
            onClick={openBudgetEditor}
            className="no-print inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#162220] hover:bg-[#1E2E2B] border border-[#1E2E2B] hover:border-emerald-500/40 text-xs font-semibold text-emerald-400 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Atur Anggaran</span>
          </button>
        </div>

        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={budgetComparison}
              margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
              barGap={6}
            >
              <CartesianGrid
                stroke="#1E2E2B"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="category"
                stroke="#64748B"
                fontSize={12}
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
                  <DarkGlassTooltip valueFormatter={(val) => formatIDR(val)} />
                }
              />
              <Bar
                dataKey="budget"
                name="Anggaran"
                fill="#1E2E2B"
                stroke="#334155"
                radius={[6, 6, 0, 0]}
                maxBarSize={34}
              />
              <Bar
                dataKey="actual"
                name="Realisasi"
                radius={[6, 6, 0, 0]}
                maxBarSize={34}
              >
                {budgetComparison.map((entry) => (
                  <Cell
                    key={entry.category}
                    fill={
                      entry.status === 'over'
                        ? '#F87171'
                        : entry.status === 'warning'
                        ? '#FBBF24'
                        : '#10B981'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Modal Editor Anggaran */}
      <AnimatePresence>
        {budgetModalOpen && (
          <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg rounded-2xl bg-[#131D1C] border border-[#1E2E2B] shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E2E2B]">
                <div className="flex items-center gap-2.5">
                  <Settings2 className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Atur Anggaran Bulanan per Kategori
                    </h3>
                    <p className="text-xs text-slate-400">
                      Nominal per bulan (otomatis dikalikan jika filter Semua Bulan)
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setBudgetModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#162220]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 max-h-[60vh] overflow-y-auto space-y-3">
                {Object.keys(draftBudgets).map((cat) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#0F1716] border border-[#1E2E2B]"
                  >
                    <span className="text-sm font-medium text-slate-200">
                      {cat}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">Rp</span>
                      <input
                        type="number"
                        min={0}
                        step={50000}
                        value={draftBudgets[cat] ?? 0}
                        onChange={(e) =>
                          setDraftBudgets((prev) => ({
                            ...prev,
                            [cat]: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-36 px-3 py-1.5 rounded-lg bg-[#131D1C] border border-[#1E2E2B] focus:border-emerald-500 text-sm font-mono text-white text-right focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#1E2E2B] bg-[#0F1716]">
                <button
                  onClick={() => setBudgetModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#162220] hover:bg-[#1E2E2B] text-xs font-semibold text-slate-300"
                >
                  Batal
                </button>
                <button
                  onClick={saveBudgets}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1211] text-xs font-bold"
                >
                  Simpan Anggaran
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

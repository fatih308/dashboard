import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  BarChart3,
  LayoutDashboard,
  PieChart,
  PiggyBank,
  RotateCcw,
  ScrollText,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { NavTab } from '../../types/finance';
import { formatRb } from '../../utils/formatters';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
}) => {
  const {
    activeTab,
    setActiveTab,
    transactions,
    filteredTransactions,
    globalKpi,
    savingsTarget,
    filters,
    resetFilters,
    resetAllDataToSheet,
  } = useFinance();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'cashflow', label: 'Arus Kas', icon: Activity },
    { id: 'categories', label: 'Kategori', icon: PieChart },
    { id: 'forecast', label: 'Prediksi', icon: TrendingUp },
    { id: 'savings', label: 'Prediksi Tabungan', icon: PiggyBank },
    {
      id: 'history',
      label: 'Riwayat',
      icon: ScrollText,
      badge: filteredTransactions.length,
    },
  ];

  const hasActiveFilter =
    filters.month !== 'ALL' ||
    filters.category !== 'ALL' ||
    filters.method !== 'ALL';

  const progressPct = Math.min(100, Math.max(0, globalKpi.savingsPercent));

  const handleSelectNav = (id: NavTab) => {
    setActiveTab(id);
    onCloseMobile();
  };

  const handleConfirmReset = async (fullRestore: boolean) => {
    setIsResetting(true);
    try {
      if (fullRestore) {
        await resetAllDataToSheet();
      } else {
        resetFilters();
      }
    } finally {
      setIsResetting(false);
      setConfirmOpen(false);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F1716] border-r border-[#1E2E2B] w-64 select-none">
      {/* Brand Logo */}
      <div className="flex items-center justify-between px-5 pt-6 pb-5 border-b border-[#1E2E2B]/70">
        <button
          onClick={() => handleSelectNav('dashboard')}
          className="flex items-center gap-3 text-left group"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/25 group-hover:scale-105 transition-transform">
            <BarChart3 className="w-5 h-5 text-[#0B1211] stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-extrabold tracking-tight text-white">
                FinBI
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                PRO
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Personal Finance BI</p>
          </div>
        </button>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#162220]"
          aria-label="Tutup sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Navigasi Analitik
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelectNav(item.id)}
              className={`relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group ${
                isActive
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-[#162220]/70'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebarActivePill"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-transparent border border-emerald-500/35 shadow-[0_0_20px_-6px_rgba(16,185,129,0.45)]"
                />
              )}
              <span className="relative z-10 flex items-center gap-3">
                <span
                  className={`p-1.5 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-emerald-500 text-[#0B1211]'
                      : 'bg-[#162220] text-slate-400 group-hover:text-emerald-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`relative z-10 px-2 py-0.5 text-[11px] font-mono font-semibold rounded-full ${
                    isActive
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
                      : 'bg-[#162220] text-slate-300 border border-[#1E2E2B]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer Widget */}
      <div className="p-4 border-t border-[#1E2E2B]/80 space-y-3 bg-[#0D1514]">
        {/* Target Tabungan Mini Card */}
        <button
          onClick={() => handleSelectNav('savings')}
          className="w-full text-left rounded-xl bg-[#131D1C] border border-[#1E2E2B] hover:border-emerald-500/40 p-3.5 transition-all group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              Target Tabungan
            </span>
            <span className="text-xs font-mono font-bold text-emerald-400">
              {globalKpi.savingsPercent.toFixed(1)}%
            </span>
          </div>

          <div className="h-2 w-full rounded-full bg-[#0B1211] overflow-hidden border border-[#1E2E2B]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 shadow-[0_0_10px_rgba(16,185,129,0.5)]"
            />
          </div>

          <div className="flex items-center justify-between mt-2 text-[11px] font-mono text-slate-400">
            <span>Rp {formatRb(globalKpi.savingsAmount)}</span>
            <span>/ {formatRb(savingsTarget)}</span>
          </div>
        </button>

        {/* Reset Button */}
        <button
          onClick={() => setConfirmOpen(true)}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#162220] hover:bg-[#1B2A27] border border-[#1E2E2B] hover:border-emerald-500/40 text-xs font-semibold text-slate-200 transition-all"
        >
          <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
          <span>Reset ({transactions.length})</span>
          {hasActiveFilter && (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          )}
        </button>
      </div>

      {/* Confirmation Dialog */}
      <AnimatePresence>
        {confirmOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="w-full max-w-md rounded-2xl bg-[#131D1C] border border-[#1E2E2B] p-6 shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                  <RotateCcw className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Konfirmasi Reset
                  </h3>
                  <p className="text-xs text-slate-400">
                    Pilih aksi reset yang ingin dijalankan
                  </p>
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed mb-5">
                Anda dapat sekadar membersihkan semua filter aktif (Bulan, Kategori,
                Metode), atau mengembalikan seluruh dataset &amp; anggaran ke data awal
                Google Spreadsheet (<span className="font-semibold text-emerald-400">Keuangan</span>).
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  disabled={isResetting}
                  onClick={() => handleConfirmReset(false)}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#162220] hover:bg-[#1E2E2B] border border-[#1E2E2B] text-xs font-semibold text-slate-200 transition-colors"
                >
                  Reset Filter Saja
                </button>
                <button
                  disabled={isResetting}
                  onClick={() => handleConfirmReset(true)}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1211] text-xs font-bold transition-colors"
                >
                  {isResetting ? 'Memulihkan...' : 'Pulihkan Data Awal Sheet'}
                </button>
              </div>
              <button
                onClick={() => setConfirmOpen(false)}
                className="w-full mt-2.5 py-2 text-xs text-slate-400 hover:text-slate-200 transition-colors"
              >
                Batal
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block shrink-0 h-screen sticky top-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="no-print fixed inset-0 z-40 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-50 h-full"
            >
              {sidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

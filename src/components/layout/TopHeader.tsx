import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Menu,
  Printer,
  RefreshCw,
  Tag,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { NavTab } from '../../types/finance';
import {
  exportTransactionsToCsv,
  exportWorkbookToExcel,
} from '../../utils/exporter';

interface TopHeaderProps {
  onOpenMobileMenu: () => void;
  onOpenImportModal: () => void;
}

const PAGE_TITLES: Record<NavTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Ringkasan Eksekutif',
    subtitle: 'Personal Finance Analytics • Overview KPI & Tren Bulanan',
  },
  cashflow: {
    title: 'Analisis Arus Kas',
    subtitle: 'Personal Finance Analytics • Likuiditas, Surplus & Pergerakan Saldo',
  },
  categories: {
    title: 'Kategori & Metode Bayar',
    subtitle: 'Personal Finance Analytics • Distribusi Pos & Matriks Cash vs Dana',
  },
  forecast: {
    title: 'Prediksi Time-Series',
    subtitle: 'Personal Finance Analytics • Simple Moving Average & Exponential Smoothing',
  },
  savings: {
    title: 'Prediksi Tabungan',
    subtitle: 'Personal Finance Analytics • Target Goal & Simulator What-If',
  },
  history: {
    title: 'Riwayat Transaksi',
    subtitle: 'Personal Finance Analytics • Buku Besar Interaktif & CRUD',
  },
};

export const TopHeader: React.FC<TopHeaderProps> = ({
  onOpenMobileMenu,
  onOpenImportModal,
}) => {
  const {
    activeTab,
    filters,
    setFilters,
    availableMonths,
    availableCategories,
    syncStatus,
    lastSyncedAt,
    syncFromSheet,
    transactions,
    filteredTransactions,
    savingsTarget,
    pushToast,
  } = useFinance();

  const [exportOpen, setExportOpen] = useState(false);
  const [exportScope, setExportScope] = useState<'filtered' | 'all'>('filtered');
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const meta = PAGE_TITLES[activeTab];
  const datasetToExport =
    exportScope === 'filtered' ? filteredTransactions : transactions;

  const handleExportCsv = () => {
    exportTransactionsToCsv(
      datasetToExport,
      `FinBI-Transaksi-${exportScope === 'filtered' ? 'Terfilter' : 'Semua'}.csv`
    );
    setExportOpen(false);
    pushToast({
      variant: 'success',
      title: 'Ekspor CSV Berhasil',
      description: `${datasetToExport.length} baris transaksi diunduh.`,
    });
  };

  const handleExportExcel = () => {
    exportWorkbookToExcel(
      datasetToExport,
      savingsTarget,
      `FinBI-Laporan-${exportScope === 'filtered' ? 'Terfilter' : 'Lengkap'}.xlsx`
    );
    setExportOpen(false);
    pushToast({
      variant: 'success',
      title: 'Ekspor Excel Multi-Sheet Berhasil',
      description: 'Workbook berisi 3 sheet: Transaksi, Ringkasan, & Proyeksi.',
    });
  };

  const handlePrintPdf = () => {
    setExportOpen(false);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  return (
    <header className="no-print sticky top-0 z-20 bg-[#0B1211]/85 backdrop-blur-xl border-b border-[#1E2E2B] px-4 sm:px-6 py-3.5">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3.5">
        {/* Left: Title + Live Status */}
        <div className="flex items-start sm:items-center gap-3">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl bg-[#131D1C] border border-[#1E2E2B] text-slate-300 hover:text-white"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">
                {meta.title}
              </h1>

              {/* Live Connection Badge */}
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                  syncStatus === 'live'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : syncStatus === 'syncing'
                    ? 'bg-sky-500/10 text-sky-300 border-sky-500/30'
                    : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                }`}
              >
                {syncStatus === 'live' ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <Wifi className="w-3 h-3" />
                    <span>Live Sheet{lastSyncedAt ? ` • ${lastSyncedAt}` : ''}</span>
                  </>
                ) : syncStatus === 'syncing' ? (
                  <>
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>Menyinkronkan...</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3" />
                    <span>Cache Offline</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 truncate">{meta.subtitle}</p>
          </div>
        </div>

        {/* Right: Global Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Month Filter */}
          <div className="relative flex items-center">
            <Calendar className="w-3.5 h-3.5 text-emerald-400 absolute left-3 pointer-events-none" />
            <select
              value={filters.month}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, month: e.target.value }))
              }
              aria-label="Filter Bulan"
              className="pl-8 pr-7 py-2 rounded-xl bg-[#131D1C] border border-[#1E2E2B] hover:border-emerald-500/40 text-xs font-medium text-slate-200 focus:outline-none focus:border-emerald-500 appearance-none cursor-pointer transition-colors"
            >
              <option value="ALL">Semua Bulan</option>
              {availableMonths.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
          </div>

          {/* Category Filter */}
          <div className="relative flex items-center">
            <Tag className="w-3.5 h-3.5 text-emerald-400 absolute left-3 pointer-events-none" />
            <select
              value={filters.category}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, category: e.target.value }))
              }
              aria-label="Filter Kategori"
              className="pl-8 pr-7 py-2 rounded-xl bg-[#131D1C] border border-[#1E2E2B] hover:border-emerald-500/40 text-xs font-medium text-slate-200 focus:outline-none focus:border-emerald-500 appearance-none cursor-pointer transition-colors"
            >
              <option value="ALL">Semua Kategori</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
          </div>

          {/* Method active chip if filtered from KPI card */}
          {filters.method !== 'ALL' && (
            <button
              onClick={() => setFilters((prev) => ({ ...prev, method: 'ALL' }))}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-sky-500/15 border border-sky-500/40 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition-colors"
              title="Klik untuk hapus filter metode pembayaran"
            >
              <Filter className="w-3 h-3" />
              <span>{filters.method}</span>
              <X className="w-3 h-3" />
            </button>
          )}

          {/* Sync Button */}
          <button
            onClick={() => void syncFromSheet()}
            disabled={syncStatus === 'syncing'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#0B1211] text-xs font-bold shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                syncStatus === 'syncing' ? 'animate-spin' : ''
              }`}
            />
            <span>Sync (Keuangan)</span>
          </button>

          {/* Import Data Button */}
          <button
            onClick={onOpenImportModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#131D1C] hover:bg-[#162220] border border-[#1E2E2B] hover:border-emerald-500/40 text-xs font-semibold text-slate-200 transition-all cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            <span>Import Data</span>
          </button>

          {/* Export Dropdown */}
          <div className="relative" ref={exportRef}>
            <button
              onClick={() => setExportOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#131D1C] hover:bg-[#162220] border border-[#1E2E2B] hover:border-emerald-500/40 text-xs font-semibold text-slate-200 transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Ekspor Data</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <AnimatePresence>
              {exportOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#131D1C] border border-[#1E2E2B] shadow-2xl p-2 z-50"
                >
                  {/* Scope Switcher */}
                  <div className="px-2 py-1.5 mb-1.5 border-b border-[#1E2E2B]">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Cakupan Data Ekspor
                    </p>
                    <div className="grid grid-cols-2 gap-1 bg-[#0B1211] p-1 rounded-lg">
                      <button
                        onClick={() => setExportScope('filtered')}
                        className={`py-1 px-2 rounded-md text-[11px] font-medium transition-colors ${
                          exportScope === 'filtered'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Filter ({filteredTransactions.length})
                      </button>
                      <button
                        onClick={() => setExportScope('all')}
                        className={`py-1 px-2 rounded-md text-[11px] font-medium transition-colors ${
                          exportScope === 'all'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Semua ({transactions.length})
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={handleExportCsv}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#162220] text-left transition-colors"
                  >
                    <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-slate-100">
                        Ekspor CSV (.csv)
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Dataset transaksi siap olah
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={handleExportExcel}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#162220] text-left transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-sky-400 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-slate-100">
                        Excel Multi-Sheet (.xlsx)
                      </p>
                      <p className="text-[10px] text-slate-400">
                        3 sheet: Transaksi, Ringkasan, Proyeksi
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={handlePrintPdf}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#162220] text-left transition-colors"
                  >
                    <Printer className="w-4 h-4 text-amber-400 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-slate-100">
                        Cetak Laporan PDF
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Mode cetak putih profesional
                      </p>
                    </div>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};

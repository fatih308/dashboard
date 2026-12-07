import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Edit3,
  Loader2,
  PlugZap,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppsScriptSetupModal } from '../components/modals/AppsScriptSetupModal';
import { useFinance } from '../context/FinanceContext';
import { Transaction, TransactionType } from '../types/finance';
import { formatIDR, getMethodColor } from '../utils/formatters';

type SortKey = 'date' | 'category' | 'method' | 'amount';

export const HistoryPage: React.FC = () => {
  const {
    transactions,
    filters,
    setFilters,
    availableMonths,
    availableCategories,
    availableMethods,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    appsScriptUrl,
    writeStatus,
  } = useFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TransactionType>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Modal Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [formDate, setFormDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [formType, setFormType] = useState<TransactionType>('Pengeluaran');
  const [formCategory, setFormCategory] = useState('Makan/Minum');
  const [formMethod, setFormMethod] = useState('Cash');
  const [formDesc, setFormDesc] = useState('');
  const [formAmount, setFormAmount] = useState('');

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [scriptModalOpen, setScriptModalOpen] = useState(false);

  const ledgerRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = transactions.filter((tx) => {
      if (filters.month !== 'ALL' && tx.monthKey !== filters.month)
        return false;
      if (filters.category !== 'ALL' && tx.category !== filters.category)
        return false;
      if (filters.method !== 'ALL' && tx.method !== filters.method)
        return false;
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (q) {
        const matchDesc = tx.description.toLowerCase().includes(q);
        const matchCat = tx.category.toLowerCase().includes(q);
        const matchMethod = tx.method.toLowerCase().includes(q);
        const matchAmt = String(tx.amount).includes(q);
        if (!matchDesc && !matchCat && !matchMethod && !matchAmt) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'date') cmp = a.date.localeCompare(b.date);
      else if (sortKey === 'category') cmp = a.category.localeCompare(b.category);
      else if (sortKey === 'method') cmp = a.method.localeCompare(b.method);
      else cmp = a.amount - b.amount;
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [
    transactions,
    filters,
    typeFilter,
    searchQuery,
    sortKey,
    sortDir,
  ]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of ledgerRows) {
      if (tx.type === 'Pemasukan') income += tx.amount;
      else expense += tx.amount;
    }
    return {
      count: ledgerRows.length,
      income,
      expense,
      net: income - expense,
    };
  }, [ledgerRows]);

  const totalPages = Math.max(1, Math.ceil(ledgerRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows = ledgerRows.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'date' || key === 'amount' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-emerald-400" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-emerald-400" />
    );
  };

  const openAddModal = () => {
    setEditingTx(null);
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormType('Pengeluaran');
    setFormCategory('Makan/Minum');
    setFormMethod('Cash');
    setFormDesc('');
    setFormAmount('');
    setModalOpen(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setFormDate(tx.date);
    setFormType(tx.type);
    setFormCategory(tx.category);
    setFormMethod(tx.method);
    setFormDesc(tx.description);
    setFormAmount(String(tx.amount));
    setModalOpen(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(formAmount);
    if (!formDate || !numericAmount || numericAmount <= 0) return;

    const payload = {
      date: formDate,
      type: formType,
      category: formCategory,
      method: formMethod,
      description: formDesc,
      amount: numericAmount,
    };

    if (editingTx) {
      updateTransaction(editingTx.id, payload);
    } else {
      addTransaction(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Two-Way Google Sheet Write Status Bar */}
      <div
        className={`no-print flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs ${
          appsScriptUrl
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
            : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {writeStatus === 'writing' ? (
            <Loader2 className="w-4 h-4 text-sky-400 animate-spin shrink-0" />
          ) : appsScriptUrl ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <PlugZap className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <div>
            {appsScriptUrl ? (
              <p className="font-semibold">
                Auto-Sync Tulis ke Google Sheet Aktif
                <span className="font-normal text-slate-300 ml-1.5">
                  — Tambah, Edit, &amp; Hapus otomatis tersimpan ke kolom A:F Google Sheet.
                </span>
              </p>
            ) : (
              <p className="font-semibold">
                Mode Simpan Lokal Browser
                <span className="font-normal text-slate-300 ml-1.5">
                  — Hubungkan Apps Script Web App agar Tambah/Edit/Hapus langsung masuk ke Google Sheet.
                </span>
              </p>
            )}
          </div>
        </div>

        <button
          onClick={() => setScriptModalOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
            appsScriptUrl
              ? 'bg-[#131D1C] hover:bg-[#162220] border border-emerald-500/40 text-emerald-300'
              : 'bg-amber-400 hover:bg-amber-300 text-[#0B1211]'
          }`}
        >
          <PlugZap className="w-3.5 h-3.5" />
          <span>{appsScriptUrl ? 'Pengaturan Sync Tulis' : 'Hubungkan Sheet (Write)'}</span>
        </button>
      </div>

      {/* Toolbar Filter & Pencarian Lengkap */}
      <div className="glass-card print-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search Bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari keterangan, kategori, metode, atau nominal..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] focus:border-emerald-500 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          {/* Multi-criteria Filters + Add Button */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.month}
              onChange={(e) => {
                setFilters((p) => ({ ...p, month: e.target.value }));
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Semua Bulan</option>
              {availableMonths.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'ALL' | TransactionType);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Semua Tipe</option>
              <option value="Pemasukan">Pemasukan</option>
              <option value="Pengeluaran">Pengeluaran</option>
            </select>

            <select
              value={filters.category}
              onChange={(e) => {
                setFilters((p) => ({ ...p, category: e.target.value }));
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Semua Kategori</option>
              {availableCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={filters.method}
              onChange={(e) => {
                setFilters((p) => ({ ...p, method: e.target.value }));
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Semua Metode</option>
              {availableMethods.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <button
              onClick={openAddModal}
              className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1211] text-xs font-bold shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Transaksi</span>
            </button>
          </div>
        </div>

        {/* Dynamic Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#1E2E2B]">
          <div className="px-3 py-2 rounded-xl bg-[#0F1716] border border-[#1E2E2B]">
            <span className="text-[11px] text-slate-400 block">
              Baris Terfilter
            </span>
            <span className="text-sm font-mono font-bold text-white">
              {summary.count} transaksi
            </span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[#0F1716] border border-[#1E2E2B]">
            <span className="text-[11px] text-slate-400 block">
              Total Pemasukan
            </span>
            <span className="text-sm font-mono font-bold text-emerald-400">
              {formatIDR(summary.income)}
            </span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[#0F1716] border border-[#1E2E2B]">
            <span className="text-[11px] text-slate-400 block">
              Total Pengeluaran
            </span>
            <span className="text-sm font-mono font-bold text-red-400">
              {formatIDR(summary.expense)}
            </span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[#0F1716] border border-[#1E2E2B]">
            <span className="text-[11px] text-slate-400 block">
              Selisih Bersih
            </span>
            <span
              className={`text-sm font-mono font-bold ${
                summary.net >= 0 ? 'text-sky-400' : 'text-red-400'
              }`}
            >
              {formatIDR(summary.net, true)}
            </span>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="glass-card print-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0F1716] text-slate-300 border-b border-[#1E2E2B]">
              <tr>
                <th className="py-3 px-4">
                  <button
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1.5 font-semibold hover:text-emerald-400"
                  >
                    Tanggal {renderSortIcon('date')}
                  </button>
                </th>
                <th className="py-3 px-4 font-semibold">Tipe</th>
                <th className="py-3 px-4">
                  <button
                    onClick={() => toggleSort('category')}
                    className="inline-flex items-center gap-1.5 font-semibold hover:text-emerald-400"
                  >
                    Kategori {renderSortIcon('category')}
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    onClick={() => toggleSort('method')}
                    className="inline-flex items-center gap-1.5 font-semibold hover:text-emerald-400"
                  >
                    Metode Pembayaran {renderSortIcon('method')}
                  </button>
                </th>
                <th className="py-3 px-4 font-semibold">Keterangan</th>
                <th className="py-3 px-4 text-right">
                  <button
                    onClick={() => toggleSort('amount')}
                    className="inline-flex items-center gap-1.5 font-semibold hover:text-emerald-400 ml-auto"
                  >
                    Nominal {renderSortIcon('amount')}
                  </button>
                </th>
                <th className="no-print py-3 px-4 text-right font-semibold">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2E2B]/60">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-slate-400 text-sm"
                  >
                    Tidak ada transaksi yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                visibleRows.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-[#162220]/60 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                      {tx.dateDisplay}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          tx.type === 'Pemasukan'
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-red-500/15 text-red-400 border-red-500/30'
                        }`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-200 whitespace-nowrap">
                      {tx.category}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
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
                    <td className="py-3 px-4 text-slate-300 max-w-xs truncate">
                      {tx.description}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap ${
                        tx.type === 'Pemasukan'
                          ? 'text-emerald-400'
                          : 'text-red-400'
                      }`}
                    >
                      {formatIDR(tx.amount)}
                    </td>
                    <td className="no-print py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(tx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-sky-500/10 transition-colors"
                          title="Edit Transaksi"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(tx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="Hapus Transaksi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[#1E2E2B] bg-[#0F1716] text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span>Tampilkan:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 rounded-lg bg-[#131D1C] border border-[#1E2E2B] text-slate-200"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={1000}>Semua</option>
            </select>
            <span>
              Menampilkan {visibleRows.length} dari {ledgerRows.length} baris
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded-lg bg-[#131D1C] border border-[#1E2E2B] disabled:opacity-40 hover:border-emerald-500/40 text-slate-200"
            >
              Prev
            </button>
            <span className="font-mono text-slate-200">
              Hal {safePage} / {totalPages}
            </span>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 rounded-lg bg-[#131D1C] border border-[#1E2E2B] disabled:opacity-40 hover:border-emerald-500/40 text-slate-200"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Add/Edit Transaction Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md rounded-2xl bg-[#131D1C] border border-[#1E2E2B] shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E2E2B]">
                <h3 className="text-base font-bold text-white">
                  {editingTx ? 'Edit Transaksi' : 'Tambah Transaksi Baru'}
                </h3>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitForm} className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Tanggal
                    </label>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Tipe Transaksi
                    </label>
                    <select
                      value={formType}
                      onChange={(e) =>
                        setFormType(e.target.value as TransactionType)
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-xs text-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="Pengeluaran">Pengeluaran</option>
                      <option value="Pemasukan">Pemasukan</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Kategori
                    </label>
                    <input
                      type="text"
                      list="finbi-categories"
                      required
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                    <datalist id="finbi-categories">
                      {Array.from(
                        new Set([
                          'Makan/Minum',
                          'Transport',
                          'Uang Harian',
                          'Job',
                          'Kebutuhan',
                          'Olahraga',
                          'Hiburan',
                          'Healing',
                          'Utang/Cicilan',
                          ...availableCategories,
                        ])
                      ).map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Metode Pembayaran
                    </label>
                    <input
                      type="text"
                      list="finbi-methods"
                      required
                      value={formMethod}
                      onChange={(e) => setFormMethod(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                    <datalist id="finbi-methods">
                      <option value="Cash" />
                      <option value="Dana" />
                      <option value="mBanking" />
                      <option value="QRIS" />
                    </datalist>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Keterangan
                  </label>
                  <input
                    type="text"
                    required
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    placeholder="Contoh: Kopi, Bensin, Gaji..."
                    className="w-full px-3 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step={1}
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="25000"
                    className="w-full px-3 py-2 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-sm font-mono font-bold text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-[#162220] text-xs font-semibold text-slate-300"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1211] text-xs font-bold"
                  >
                    {editingTx ? 'Simpan Perubahan' : 'Tambahkan'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm rounded-2xl bg-[#131D1C] border border-[#1E2E2B] p-6 shadow-2xl"
            >
              <h3 className="text-base font-bold text-white mb-2">
                Hapus Transaksi?
              </h3>
              <p className="text-xs text-slate-300 mb-4 leading-relaxed">
                Transaksi <span className="font-semibold text-white">{deleteTarget.description}</span> ({formatIDR(deleteTarget.amount)}) pada {deleteTarget.dateDisplay} akan dihapus{' '}
                {appsScriptUrl ? 'dari Google Sheet dan dashboard.' : 'dari dashboard lokal.'}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl bg-[#162220] text-xs font-semibold text-slate-300"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    deleteTransaction(deleteTarget.id);
                    setDeleteTarget(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-red-500 hover:bg-red-400 text-white text-xs font-bold"
                >
                  Hapus
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AppsScriptSetupModal
        open={scriptModalOpen}
        onClose={() => setScriptModalOpen(false)}
      />
    </div>
  );
};

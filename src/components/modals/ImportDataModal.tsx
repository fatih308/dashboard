import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Link2,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { DEFAULT_SHEET_URL, SheetParseResult } from '../../types/finance';
import { formatIDR } from '../../utils/formatters';
import {
  extractGoogleSheetId,
  fetchGoogleSheetCsv,
  parseCsvToTransactions,
} from '../../utils/sheetParser';

interface ImportDataModalProps {
  open: boolean;
  onClose: () => void;
}

export const ImportDataModal: React.FC<ImportDataModalProps> = ({
  open,
  onClose,
}) => {
  const { sheetUrl, applyImportedTransactions, pushToast } = useFinance();

  const [tab, setTab] = useState<'sheets' | 'csv'>('sheets');
  const [urlInput, setUrlInput] = useState(sheetUrl || DEFAULT_SHEET_URL);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<SheetParseResult | null>(
    null
  );
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const detectedSheetId = useMemo(
    () => extractGoogleSheetId(urlInput),
    [urlInput]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleFetchPreview = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetchGoogleSheetCsv(urlInput);
      setPreviewResult(res);
    } catch (err) {
      setPreviewResult(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengambil data dari Google Spreadsheet.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCsvFile = (file: File) => {
    setErrorMsg(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const parsed = parseCsvToTransactions(text);
      if (parsed.transactions.length === 0) {
        setPreviewResult(null);
        setErrorMsg(
          'Tidak ditemukan transaksi valid (Tanggal DD/MM/YYYY & Nominal > 0) pada file CSV ini.'
        );
      } else {
        setPreviewResult(parsed);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Gagal membaca file CSV dari perangkat.');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleApply = () => {
    if (!previewResult || previewResult.transactions.length === 0) return;
    const countAdded = applyImportedTransactions(
      previewResult.transactions,
      importMode,
      previewResult.extractedSavingsTarget,
      tab === 'sheets' ? urlInput : undefined
    );
    pushToast({
      variant: 'success',
      title:
        importMode === 'replace'
          ? `Import Berhasil (${countAdded} transaksi)`
          : `Digabungkan (+${countAdded} transaksi baru)`,
      description:
        previewResult.extractedSavingsTarget
          ? `Target tabungan ${formatIDR(previewResult.extractedSavingsTarget)} ikut diperbarui.`
          : 'Seluruh grafik dan kalkulasi saldo telah diperbarui.',
    });
    setPreviewResult(null);
    onClose();
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="w-full max-w-2xl rounded-2xl bg-[#131D1C] border border-[#1E2E2B] shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E2E2B]">
            <div>
              <h3 className="text-base font-bold text-white">
                Import &amp; Sinkronisasi Data Keuangan
              </h3>
              <p className="text-xs text-slate-400">
                Smart parser otomatis memfilter baris ringkasan H:L dan mengekstrak Target Tabungan
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#162220]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 2 Tabs */}
          <div className="px-6 pt-4">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B1211] border border-[#1E2E2B]">
              <button
                onClick={() => {
                  setTab('sheets');
                  setErrorMsg(null);
                  setPreviewResult(null);
                }}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all ${
                  tab === 'sheets'
                    ? 'bg-emerald-500 text-[#0B1211]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                Link Google Spreadsheet
              </button>
              <button
                onClick={() => {
                  setTab('csv');
                  setErrorMsg(null);
                  setPreviewResult(null);
                }}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all ${
                  tab === 'csv'
                    ? 'bg-emerald-500 text-[#0B1211]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Upload File CSV
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
            {tab === 'sheets' ? (
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-300">
                  URL Google Spreadsheet (Publik / Viewer)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0B1211] border border-[#1E2E2B] focus:border-emerald-500 text-xs text-slate-100 focus:outline-none"
                  />
                  <button
                    onClick={handleFetchPreview}
                    disabled={loading || !detectedSheetId}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-[#0B1211] text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Ambil &amp; Pratinjau Data</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Sheet ID Terdeteksi:{' '}
                  <span className="font-mono text-emerald-400">
                    {detectedSheetId || 'Tidak valid'}
                  </span>
                </p>
              </div>
            ) : (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleCsvFile(f);
                  }}
                />
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) handleCsvFile(f);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-all ${
                    dragging
                      ? 'border-emerald-400 bg-emerald-500/10'
                      : 'border-[#1E2E2B] hover:border-emerald-500/50 bg-[#0B1211]/60'
                  }`}
                >
                  <UploadCloud className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-white">
                    {fileName
                      ? `File dipilih: ${fileName}`
                      : 'Tarik & lepas file .csv ke sini, atau klik untuk memilih'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Mendukung pemisah koma (,) atau titik koma (;) secara otomatis via PapaParse
                  </p>
                </div>
              </div>
            )}

            {/* Error Alert */}
            {errorMsg && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Preview Section */}
            {previewResult && (
              <div className="space-y-3 pt-2 border-t border-[#1E2E2B]">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                  <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {previewResult.transactions.length} transaksi valid terdeteksi
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] font-mono text-slate-300">
                    {previewResult.skippedRows > 0 && (
                      <span>Baris non-transaksi dilewati: {previewResult.skippedRows}</span>
                    )}
                    {previewResult.extractedSavingsTarget && (
                      <span className="text-amber-300">
                        Target: {formatIDR(previewResult.extractedSavingsTarget)}
                      </span>
                    )}
                  </div>
                </div>

                {/* 5-row Preview Table */}
                <div className="rounded-xl border border-[#1E2E2B] overflow-hidden">
                  <div className="px-3 py-2 bg-[#0F1716] text-[11px] font-semibold text-slate-400 border-b border-[#1E2E2B]">
                    Pratinjau 5 Baris Pertama
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-[#0B1211] text-slate-400">
                        <tr>
                          <th className="py-2 px-3">Tanggal</th>
                          <th className="py-2 px-3">Tipe</th>
                          <th className="py-2 px-3">Kategori</th>
                          <th className="py-2 px-3">Metode</th>
                          <th className="py-2 px-3">Keterangan</th>
                          <th className="py-2 px-3 text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E2E2B]/60">
                        {previewResult.transactions.slice(0, 5).map((tx) => (
                          <tr key={tx.id}>
                            <td className="py-2 px-3 font-mono text-slate-300">
                              {tx.dateDisplay}
                            </td>
                            <td className="py-2 px-3 text-slate-200">{tx.type}</td>
                            <td className="py-2 px-3 text-slate-200">
                              {tx.category}
                            </td>
                            <td className="py-2 px-3 text-slate-300">{tx.method}</td>
                            <td className="py-2 px-3 text-slate-300">
                              {tx.description}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-semibold text-emerald-400">
                              {formatIDR(tx.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mode Choice */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setImportMode('replace')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      importMode === 'replace'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-white'
                        : 'bg-[#0F1716] border-[#1E2E2B] text-slate-400'
                    }`}
                  >
                    <p className="text-xs font-bold">Ganti Semua Data</p>
                    <p className="text-[11px] opacity-80 mt-0.5">
                      Timpa dataset aktif dengan data baru
                    </p>
                  </button>
                  <button
                    onClick={() => setImportMode('merge')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      importMode === 'merge'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-white'
                        : 'bg-[#0F1716] border-[#1E2E2B] text-slate-400'
                    }`}
                  >
                    <p className="text-xs font-bold">
                      Gabungkan (Lewati Duplikat)
                    </p>
                    <p className="text-[11px] opacity-80 mt-0.5">
                      Tambahkan baris baru yang belum ada
                    </p>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#1E2E2B] bg-[#0F1716]">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#162220] hover:bg-[#1E2E2B] text-xs font-semibold text-slate-300"
            >
              Batal
            </button>
            <button
              disabled={!previewResult || previewResult.transactions.length === 0}
              onClick={handleApply}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#0B1211] text-xs font-bold cursor-pointer"
            >
              Terapkan ke Dashboard
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

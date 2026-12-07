import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Link2,
  Loader2,
  PlugZap,
  Trash2,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  callAppsScript,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
} from '../../utils/appsScriptClient';

interface AppsScriptSetupModalProps {
  open: boolean;
  onClose: () => void;
}

export const AppsScriptSetupModal: React.FC<AppsScriptSetupModalProps> = ({
  open,
  onClose,
}) => {
  const { appsScriptUrl, setAppsScriptUrl, pushToast } = useFinance();

  const [urlInput, setUrlInput] = useState(appsScriptUrl);
  const [copied, setCopied] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setUrlInput(appsScriptUrl);
      setTestResult(null);
    }
  }, [open, appsScriptUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      pushToast({
        variant: 'success',
        title: 'Kode Apps Script Disalin',
        description: 'Silakan tempel di Extensions → Apps Script pada Google Sheet Anda.',
      });
    } catch {
      pushToast({
        variant: 'warning',
        title: 'Salin Manual',
        description: 'Blok kode di kotak lalu tekan Ctrl+C.',
      });
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await callAppsScript(urlInput, { action: 'ping' });
      setTestResult({
        ok: true,
        message: res.message || `Terhubung ke sheet ${res.sheetName ?? ''}`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menghubungi URL Apps Script.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    const clean = urlInput.trim();
    if (!clean.startsWith('https://script.google.com/')) {
      setTestResult({
        ok: false,
        message:
          'URL harus berupa Web App Google Apps Script (diawali https://script.google.com/).',
      });
      return;
    }
    setAppsScriptUrl(clean);
    pushToast({
      variant: 'success',
      title: 'Two-Way Sync Google Sheet Aktif',
      description:
        'Setiap Tambah, Edit, atau Hapus di Riwayat kini langsung dikirim ke Google Sheet.',
    });
    onClose();
  };

  const handleDisconnect = () => {
    setAppsScriptUrl('');
    setUrlInput('');
    setTestResult(null);
    pushToast({
      variant: 'info',
      title: 'Sinkronisasi Tulis Dinonaktifkan',
      description: 'CRUD Riwayat kembali ke mode simpan lokal browser.',
    });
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
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                <PlugZap className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Hubungkan Tulis Otomatis ke Google Sheet (Two-Way Sync)
                </h3>
                <p className="text-xs text-slate-400">
                  Agar Tambah, Edit, dan Hapus di Riwayat langsung masuk ke kolom A:F Google Sheet
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#162220]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
            {/* Step 1: Copy Script */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5" />
                  Langkah 1: Salin Kode Google Apps Script
                </span>
                <button
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-semibold text-emerald-300 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Kode</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-[#0B1211] border border-[#1E2E2B] text-[11px] font-mono text-slate-300 overflow-x-auto max-h-44 leading-relaxed">
                {GOOGLE_APPS_SCRIPT_TEMPLATE}
              </pre>
            </div>

            {/* Step 2: Deploy Guide */}
            <div className="p-4 rounded-xl bg-[#0F1716] border border-[#1E2E2B] space-y-1.5 text-xs text-slate-300">
              <p className="font-bold text-white mb-1">
                Langkah 2: Deploy di Google Spreadsheet Anda
              </p>
              <ol className="list-decimal list-inside space-y-1 text-slate-300">
                <li>
                  Buka Google Sheet <span className="text-emerald-400 font-semibold">Keuangan</span>, klik menu{' '}
                  <span className="font-mono text-slate-100">Extensions → Apps Script</span>.
                </li>
                <li>
                  Hapus isi default, lalu tempel kode yang sudah disalin di atas dan klik ikon{' '}
                  <span className="font-semibold text-white">Save</span>.
                </li>
                <li>
                  Klik <span className="font-semibold text-white">Deploy → New deployment</span> → pilih tipe{' '}
                  <span className="font-semibold text-sky-300">Web app</span>.
                </li>
                <li>
                  Atur <span className="font-semibold text-white">Execute as: Me</span> dan{' '}
                  <span className="font-semibold text-amber-300">Who has access: Anyone</span>, lalu klik{' '}
                  <span className="font-semibold text-white">Deploy</span> &amp; izinkan aksesnya.
                </li>
              </ol>
            </div>

            {/* Step 3: Paste Web App URL */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-emerald-400">
                Langkah 3: Tempel URL Web App Apps Script
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      setTestResult(null);
                    }}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0B1211] border border-[#1E2E2B] focus:border-emerald-500 text-xs font-mono text-slate-100 focus:outline-none"
                  />
                </div>
                <button
                  onClick={handleTestConnection}
                  disabled={testing || !urlInput.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-[#0B1211] text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Uji Koneksi</span>
                </button>
              </div>

              {testResult && (
                <div
                  className={`flex items-start gap-2 p-3 rounded-xl border text-xs ${
                    testResult.ok
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-red-500/10 border-red-500/30 text-red-300'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-t border-[#1E2E2B] bg-[#0F1716]">
            <div>
              {appsScriptUrl && (
                <button
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-xs font-semibold text-red-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Putuskan Koneksi</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#162220] hover:bg-[#1E2E2B] text-xs font-semibold text-slate-300"
              >
                Tutup
              </button>
              <button
                disabled={!urlInput.trim()}
                onClick={handleSave}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#0B1211] text-xs font-bold cursor-pointer"
              >
                Simpan &amp; Aktifkan
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

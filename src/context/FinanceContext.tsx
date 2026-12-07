import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import fallbackCsvRaw from '../data/fallbackSheet.csv?raw';
import {
  BudgetMap,
  DEFAULT_BUDGETS,
  DEFAULT_SAVINGS_TARGET,
  DEFAULT_SHEET_URL,
  GlobalFilters,
  NavTab,
  SyncStatus,
  ToastItem,
  Transaction,
} from '../types/finance';
import {
  computeKpiSummary,
  filterTransactions,
  KpiSummary,
} from '../utils/analytics';
import {
  AppsScriptTxPayload,
  callAppsScript,
} from '../utils/appsScriptClient';
import { formatMonthLabel } from '../utils/formatters';
import {
  fetchGoogleSheetCsv,
  normalizeCategory,
  normalizeMethod,
  parseCsvToTransactions,
  parseDateDDMMYYYY,
} from '../utils/sheetParser';

const STORAGE_KEYS = {
  TRANSACTIONS: 'finbi_v1_transactions',
  SHEET_URL: 'finbi_v1_sheet_url',
  APPS_SCRIPT_URL: 'finbi_v1_apps_script_url',
  SAVINGS_TARGET: 'finbi_v1_savings_target',
  BUDGETS: 'finbi_v1_budgets',
  LAST_SYNC: 'finbi_v1_last_sync',
};

interface FinanceContextValue {
  transactions: Transaction[];
  filteredTransactions: Transaction[];
  filters: GlobalFilters;
  setFilters: React.Dispatch<React.SetStateAction<GlobalFilters>>;
  resetFilters: () => void;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  sheetUrl: string;
  setSheetUrl: (url: string) => void;
  appsScriptUrl: string;
  setAppsScriptUrl: (url: string) => void;
  writeStatus: 'idle' | 'writing' | 'error';
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncFromSheet: (urlOverride?: string, silent?: boolean) => Promise<void>;
  savingsTarget: number;
  setSavingsTarget: (val: number) => void;
  budgets: BudgetMap;
  setBudgets: React.Dispatch<React.SetStateAction<BudgetMap>>;
  availableMonths: Array<{ key: string; label: string }>;
  availableCategories: string[];
  availableMethods: string[];
  kpi: KpiSummary;
  globalKpi: KpiSummary;
  addTransaction: (tx: Omit<Transaction, 'id' | 'dateDisplay' | 'monthKey' | 'monthLabel'>) => void;
  updateTransaction: (id: string, tx: Omit<Transaction, 'id' | 'dateDisplay' | 'monthKey' | 'monthLabel'>) => void;
  deleteTransaction: (id: string) => void;
  applyImportedTransactions: (
    incoming: Transaction[],
    mode: 'replace' | 'merge',
    newTarget?: number | null,
    sourceUrl?: string
  ) => number;
  resetAllDataToSheet: () => Promise<void>;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function loadFallbackTransactions(): {
  transactions: Transaction[];
  target: number;
} {
  const parsed = parseCsvToTransactions(fallbackCsvRaw);
  return {
    transactions: parsed.transactions,
    target: parsed.extractedSavingsTarget ?? DEFAULT_SAVINGS_TARGET,
  };
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const fallbackInit = useMemo(() => loadFallbackTransactions(), []);

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      if (cached) {
        const arr = JSON.parse(cached) as Transaction[];
        if (Array.isArray(arr) && arr.length > 0) return arr;
      }
    } catch {
      // ignore storage errors
    }
    return fallbackInit.transactions;
  });

  const [sheetUrl, setSheetUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.SHEET_URL) || DEFAULT_SHEET_URL;
    } catch {
      return DEFAULT_SHEET_URL;
    }
  });

  const [appsScriptUrl, setAppsScriptUrlState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.APPS_SCRIPT_URL) || '';
    } catch {
      return '';
    }
  });

  const [writeStatus, setWriteStatus] = useState<'idle' | 'writing' | 'error'>(
    'idle'
  );
  const transactionsRef = useRef<Transaction[]>(transactions);
  transactionsRef.current = transactions;

  const [savingsTarget, setSavingsTargetState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SAVINGS_TARGET);
      if (saved) {
        const num = Number(saved);
        if (isFinite(num) && num > 0) return num;
      }
    } catch {
      // ignore
    }
    return fallbackInit.target;
  });

  const [budgets, setBudgets] = useState<BudgetMap>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BUDGETS);
      if (saved) return JSON.parse(saved) as BudgetMap;
    } catch {
      // ignore
    }
    return DEFAULT_BUDGETS;
  });

  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.LAST_SYNC);
    } catch {
      return null;
    }
  });

  const [filters, setFilters] = useState<GlobalFilters>({
    month: 'ALL',
    category: 'ALL',
    method: 'ALL',
  });

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    } catch {
      // ignore quota errors
    }
  }, [transactions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SHEET_URL, sheetUrl);
    } catch {
      // ignore
    }
  }, [sheetUrl]);

  const setAppsScriptUrl = useCallback((url: string) => {
    const clean = url.trim();
    setAppsScriptUrlState(clean);
    try {
      if (clean) {
        localStorage.setItem(STORAGE_KEYS.APPS_SCRIPT_URL, clean);
      } else {
        localStorage.removeItem(STORAGE_KEYS.APPS_SCRIPT_URL);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SAVINGS_TARGET, String(savingsTarget));
    } catch {
      // ignore
    }
  }, [savingsTarget]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets));
    } catch {
      // ignore
    }
  }, [budgets]);

  const setSavingsTarget = useCallback((val: number) => {
    const clean = Math.max(100000, Math.round(val));
    setSavingsTargetState(clean);
  }, []);

  const syncFromSheet = useCallback(
    async (urlOverride?: string, silent = false) => {
      const targetUrl = urlOverride || sheetUrl || DEFAULT_SHEET_URL;
      setSyncStatus('syncing');
      try {
        const res = await fetchGoogleSheetCsv(targetUrl);
        setTransactions(res.transactions);
        if (res.extractedSavingsTarget && res.extractedSavingsTarget > 0) {
          setSavingsTargetState(res.extractedSavingsTarget);
        }
        if (urlOverride) {
          setSheetUrl(urlOverride);
        }
        const stamp = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setLastSyncedAt(stamp);
        try {
          localStorage.setItem(STORAGE_KEYS.LAST_SYNC, stamp);
        } catch {
          // ignore
        }
        setSyncStatus('live');
        if (!silent) {
          pushToast({
            variant: 'success',
            title: `Sinkronisasi Berhasil (${res.transactions.length} transaksi)`,
            description:
              res.skippedRows > 0
                ? `${res.skippedRows} baris non-transaksi/ringkasan dilewati otomatis.`
                : 'Data Live Google Sheet Keuangan telah diperbarui.',
          });
        }
      } catch (err) {
        setSyncStatus('offline');
        const msg =
          err instanceof Error ? err.message : 'Gagal menghubungi Google Sheets.';
        if (!silent) {
          pushToast({
            variant: 'warning',
            title: 'Menggunakan Cache / Dataset Offline',
            description: msg,
          });
        }
      }
    },
    [pushToast, sheetUrl]
  );

  // Initial auto-sync on app mount
  useEffect(() => {
    void syncFromSheet(DEFAULT_SHEET_URL, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredTransactions = useMemo(
    () => filterTransactions(transactions, filters),
    [transactions, filters]
  );

  const availableMonths = useMemo(() => {
    const keys = Array.from(new Set(transactions.map((t) => t.monthKey))).sort();
    return keys.map((key) => ({ key, label: formatMonthLabel(key) }));
  }, [transactions]);

  const availableCategories = useMemo(() => {
    return Array.from(new Set(transactions.map((t) => t.category))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [transactions]);

  const availableMethods = useMemo(() => {
    return Array.from(new Set(transactions.map((t) => t.method))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [transactions]);

  const kpi = useMemo(
    () => computeKpiSummary(filteredTransactions, savingsTarget),
    [filteredTransactions, savingsTarget]
  );

  const globalKpi = useMemo(
    () => computeKpiSummary(transactions, savingsTarget),
    [transactions, savingsTarget]
  );

  const resetFilters = useCallback(() => {
    setFilters({ month: 'ALL', category: 'ALL', method: 'ALL' });
  }, []);

  const toScriptPayload = (tx: Transaction): AppsScriptTxPayload => ({
    dateDisplay: tx.dateDisplay,
    type: tx.type,
    category: tx.category,
    method: tx.method,
    description: tx.description,
    amount: tx.amount,
  });

  const addTransaction = useCallback(
    (input: Omit<Transaction, 'id' | 'dateDisplay' | 'monthKey' | 'monthLabel'>) => {
      const parsedDate = parseDateDDMMYYYY(input.date);
      if (!parsedDate) return;
      const newTx: Transaction = {
        id: `tx-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: parsedDate.iso,
        dateDisplay: parsedDate.display,
        monthKey: parsedDate.monthKey,
        monthLabel: parsedDate.monthLabel,
        type: input.type,
        category: normalizeCategory(input.category),
        method: normalizeMethod(input.method),
        description: input.description.trim() || '-',
        amount: Math.max(1, Math.round(input.amount)),
      };
      setTransactions((prev) => [newTx, ...prev]);

      if (appsScriptUrl) {
        setWriteStatus('writing');
        void callAppsScript(appsScriptUrl, {
          action: 'add',
          transaction: toScriptPayload(newTx),
        })
          .then((res) => {
            setWriteStatus('idle');
            if (res.sheetRow) {
              setTransactions((prev) =>
                prev.map((item) =>
                  item.id === newTx.id
                    ? { ...item, sheetRow: res.sheetRow }
                    : item
                )
              );
            }
            pushToast({
              variant: 'success',
              title: 'Masuk ke Google Sheet & Dashboard',
              description: `${newTx.type} ${newTx.category} (${newTx.dateDisplay}) tersimpan di baris ${res.sheetRow ?? 'baru'}.`,
            });
          })
          .catch((err) => {
            setWriteStatus('error');
            pushToast({
              variant: 'warning',
              title: 'Tersimpan Lokal, Gagal Kirim ke Sheet',
              description:
                err instanceof Error ? err.message : 'Periksa URL Apps Script.',
            });
          });
      } else {
        pushToast({
          variant: 'info',
          title: 'Transaksi Ditambahkan (Lokal)',
          description:
            'Tersimpan di browser. Hubungkan Apps Script di Riwayat agar otomatis masuk ke Google Sheet.',
        });
      }
    },
    [appsScriptUrl, pushToast]
  );

  const updateTransaction = useCallback(
    (
      id: string,
      input: Omit<Transaction, 'id' | 'dateDisplay' | 'monthKey' | 'monthLabel'>
    ) => {
      const parsedDate = parseDateDDMMYYYY(input.date);
      if (!parsedDate) return;
      const existing = transactionsRef.current.find((t) => t.id === id);
      const updatedTx: Transaction = {
        ...(existing || {
          id,
          date: parsedDate.iso,
          dateDisplay: parsedDate.display,
          monthKey: parsedDate.monthKey,
          monthLabel: parsedDate.monthLabel,
          type: input.type,
          category: input.category,
          method: input.method,
          description: input.description,
          amount: input.amount,
        }),
        date: parsedDate.iso,
        dateDisplay: parsedDate.display,
        monthKey: parsedDate.monthKey,
        monthLabel: parsedDate.monthLabel,
        type: input.type,
        category: normalizeCategory(input.category),
        method: normalizeMethod(input.method),
        description: input.description.trim() || '-',
        amount: Math.max(1, Math.round(input.amount)),
      };

      setTransactions((prev) =>
        prev.map((tx) => (tx.id === id ? updatedTx : tx))
      );

      if (appsScriptUrl && existing) {
        setWriteStatus('writing');
        void callAppsScript(appsScriptUrl, {
          action: 'edit',
          sheetRow: existing.sheetRow,
          match: toScriptPayload(existing),
          transaction: toScriptPayload(updatedTx),
        })
          .then(() => {
            setWriteStatus('idle');
            pushToast({
              variant: 'success',
              title: 'Diperbarui di Google Sheet & Dashboard',
              description: 'Perubahan baris telah disimpan ke Google Sheet.',
            });
          })
          .catch((err) => {
            setWriteStatus('error');
            pushToast({
              variant: 'warning',
              title: 'Diperbarui Lokal, Gagal Update Sheet',
              description:
                err instanceof Error ? err.message : 'Periksa URL Apps Script.',
            });
          });
      } else {
        pushToast({
          variant: 'success',
          title: 'Transaksi Diperbarui (Lokal)',
          description: 'Semua metrik & grafik telah direkalkulasi.',
        });
      }
    },
    [appsScriptUrl, pushToast]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      const existing = transactionsRef.current.find((t) => t.id === id);
      setTransactions((prev) => prev.filter((tx) => tx.id !== id));

      if (appsScriptUrl && existing) {
        setWriteStatus('writing');
        void callAppsScript(appsScriptUrl, {
          action: 'delete',
          sheetRow: existing.sheetRow,
          match: toScriptPayload(existing),
        })
          .then(() => {
            setWriteStatus('idle');
            pushToast({
              variant: 'success',
              title: 'Dihapus dari Google Sheet & Dashboard',
              description: 'Baris dihapus tanpa menggeser ringkasan H:L.',
            });
          })
          .catch((err) => {
            setWriteStatus('error');
            pushToast({
              variant: 'warning',
              title: 'Dihapus Lokal, Gagal Hapus di Sheet',
              description:
                err instanceof Error ? err.message : 'Periksa URL Apps Script.',
            });
          });
      } else {
        pushToast({
          variant: 'info',
          title: 'Transaksi Dihapus (Lokal)',
          description: 'Saldo dan laporan langsung diperbarui.',
        });
      }
    },
    [appsScriptUrl, pushToast]
  );

  const applyImportedTransactions = useCallback(
    (
      incoming: Transaction[],
      mode: 'replace' | 'merge',
      newTarget?: number | null,
      sourceUrl?: string
    ): number => {
      let addedCount = incoming.length;
      if (mode === 'replace') {
        setTransactions(incoming);
      } else {
        setTransactions((prev) => {
          const sig = (t: Transaction) =>
            `${t.date}|${t.type}|${t.category}|${t.method}|${t.description.toLowerCase()}|${t.amount}`;
          const existing = new Set(prev.map(sig));
          const unique = incoming.filter((t) => !existing.has(sig(t)));
          addedCount = unique.length;
          return [...prev, ...unique];
        });
      }
      if (newTarget && newTarget > 0) {
        setSavingsTargetState(newTarget);
      }
      if (sourceUrl) {
        setSheetUrl(sourceUrl);
        setSyncStatus('live');
      }
      resetFilters();
      return addedCount;
    },
    [resetFilters]
  );

  const resetAllDataToSheet = useCallback(async () => {
    resetFilters();
    setBudgets(DEFAULT_BUDGETS);
    setSavingsTargetState(fallbackInit.target);
    try {
      await syncFromSheet(DEFAULT_SHEET_URL, true);
      pushToast({
        variant: 'success',
        title: 'Reset Berhasil',
        description: 'Filter dibersihkan & data dikembalikan ke sumber Google Sheet.',
      });
    } catch {
      setTransactions(fallbackInit.transactions);
      pushToast({
        variant: 'info',
        title: 'Reset ke Dataset Default',
        description: `Filter dibersihkan & ${fallbackInit.transactions.length} transaksi dimuat ulang.`,
      });
    }
  }, [fallbackInit.target, fallbackInit.transactions, pushToast, resetFilters, syncFromSheet]);

  const value: FinanceContextValue = {
    transactions,
    filteredTransactions,
    filters,
    setFilters,
    resetFilters,
    activeTab,
    setActiveTab,
    sheetUrl,
    setSheetUrl,
    appsScriptUrl,
    setAppsScriptUrl,
    writeStatus,
    syncStatus,
    lastSyncedAt,
    syncFromSheet,
    savingsTarget,
    setSavingsTarget,
    budgets,
    setBudgets,
    availableMonths,
    availableCategories,
    availableMethods,
    kpi,
    globalKpi,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    applyImportedTransactions,
    resetAllDataToSheet,
    toasts,
    pushToast,
    dismissToast,
  };

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}

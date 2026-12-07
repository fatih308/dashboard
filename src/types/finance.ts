export type TransactionType = 'Pemasukan' | 'Pengeluaran';

export type NavTab =
  | 'dashboard'
  | 'cashflow'
  | 'categories'
  | 'forecast'
  | 'savings'
  | 'history';

export interface Transaction {
  id: string;
  sheetRow?: number;  // 1-based row number in Google Sheet (2+)
  date: string;       // ISO YYYY-MM-DD for accurate sorting & filtering
  dateDisplay: string; // DD/MM/YYYY
  monthKey: string;   // YYYY-MM
  monthLabel: string; // e.g. "Sep 2026"
  type: TransactionType;
  category: string;
  method: string;     // Cash, Dana, mBanking, QRIS, etc.
  description: string;
  amount: number;
}

export interface SheetParseResult {
  transactions: Transaction[];
  extractedSavingsTarget: number | null;
  skippedRows: number;
  rawRowCount: number;
  warnings: string[];
}

export interface BudgetMap {
  [category: string]: number;
}

export interface GlobalFilters {
  month: string;    // 'ALL' or 'YYYY-MM'
  category: string; // 'ALL' or category name
  method: string;   // 'ALL' or payment method name
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info' | 'warning';
}

export type SyncStatus = 'idle' | 'syncing' | 'live' | 'offline' | 'error';

export const DEFAULT_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1hJ92zqEGZOfgn4bFkgin5Ya7wO-Qlkk_JIEB5E5h7mo/edit?usp=sharing';

export const DEFAULT_SHEET_ID = '1hJ92zqEGZOfgn4bFkgin5Ya7wO-Qlkk_JIEB5E5h7mo';

export const DEFAULT_SAVINGS_TARGET = 2000000;

export const DEFAULT_BUDGETS: BudgetMap = {
  'Makan/Minum': 1500000,
  Transport: 750000,
  Kebutuhan: 800000,
  Hiburan: 350000,
  Olahraga: 250000,
  Healing: 500000,
  'Uang Harian': 600000,
};

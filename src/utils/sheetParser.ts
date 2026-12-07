import Papa from 'papaparse';
import {
  DEFAULT_SHEET_ID,
  SheetParseResult,
  Transaction,
  TransactionType,
} from '../types/finance';
import { formatMonthLabel } from './formatters';

export function extractGoogleSheetId(inputUrl: string): string | null {
  const trimmed = inputUrl.trim();
  if (!trimmed) return null;
  // Direct ID check (alphanumeric, -, _ of length >= 20)
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) return match[1];
  return null;
}

export function buildGoogleSheetCsvUrl(urlOrId: string): string | null {
  const id = extractGoogleSheetId(urlOrId);
  if (!id) return null;
  // Preserve gid if explicitly provided in URL
  const gidMatch = urlOrId.match(/[?&#]gid=(\d+)/);
  const gidParam = gidMatch ? `&gid=${gidMatch[1]}` : '';
  return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv${gidParam}`;
}

export function parseIndonesianNumber(raw: unknown): number {
  if (typeof raw === 'number') return isFinite(raw) ? raw : 0;
  if (raw === null || raw === undefined) return 0;
  let str = String(raw).trim();
  if (!str) return 0;
  // Remove Rp, spaces, currency markers
  str = str.replace(/rp/gi, '').replace(/\s+/g, '');
  // Handle thousand separators vs decimal commas
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(str)) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(str)) {
    str = str.replace(/,/g, '');
  } else if (/^\d+,\d+$/.test(str)) {
    str = str.replace(',', '.');
  } else {
    str = str.replace(/[^0-9.-]/g, '');
  }
  const num = parseFloat(str);
  return isFinite(num) ? num : 0;
}

export function parseDateDDMMYYYY(raw: unknown): {
  iso: string;
  display: string;
  monthKey: string;
  monthLabel: string;
} | null {
  if (!raw) return null;
  const str = String(raw).trim();
  // Match DD/MM/YYYY or D/M/YYYY or DD-MM-YYYY
  let match = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  let day: number;
  let month: number;
  let year: number;

  if (match) {
    day = parseInt(match[1], 10);
    month = parseInt(match[2], 10);
    year = parseInt(match[3], 10);
  } else {
    // Also accept YYYY-MM-DD
    match = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (!match) return null;
    year = parseInt(match[1], 10);
    month = parseInt(match[2], 10);
    day = parseInt(match[3], 10);
  }

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1990 || year > 2100) {
    return null;
  }

  const probe = new Date(year, month - 1, day);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return null;
  }

  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  const iso = `${year}-${mm}-${dd}`;
  const display = `${dd}/${mm}/${year}`;
  const monthKey = `${year}-${mm}`;
  const monthLabel = formatMonthLabel(monthKey);
  return { iso, display, monthKey, monthLabel };
}

export function normalizeCategory(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Lainnya';
  const lower = cleaned.toLowerCase();
  const canonicalMap: Record<string, string> = {
    'makan/minum': 'Makan/Minum',
    'makan / minum': 'Makan/Minum',
    makan: 'Makan/Minum',
    transport: 'Transport',
    transportasi: 'Transport',
    'uang harian': 'Uang Harian',
    kebutuhan: 'Kebutuhan',
    job: 'Job',
    olahraga: 'Olahraga',
    hiburan: 'Hiburan',
    healing: 'Healing',
    utang: 'Utang/Cicilan',
    cicilan: 'Utang/Cicilan',
    'utang/cicilan': 'Utang/Cicilan',
    'utang & cicilan': 'Utang/Cicilan',
  };
  if (canonicalMap[lower]) return canonicalMap[lower];
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function normalizeMethod(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Cash';
  const lower = cleaned.toLowerCase();
  if (lower === 'cash' || lower === 'tunai') return 'Cash';
  if (lower === 'dana') return 'Dana';
  if (lower === 'mbanking' || lower === 'm-banking' || lower === 'mobile banking') return 'mBanking';
  if (lower === 'qris') return 'QRIS';
  return cleaned;
}

export function normalizeType(raw: string): TransactionType | null {
  const lower = raw.trim().toLowerCase();
  if (lower === 'pemasukan' || lower === 'income' || lower === 'masuk') return 'Pemasukan';
  if (lower === 'pengeluaran' || lower === 'expense' || lower === 'keluar') return 'Pengeluaran';
  return null;
}

export function parseCsvToTransactions(csvText: string): SheetParseResult {
  const parsed = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: false,
  });

  const rows = parsed.data || [];
  const transactions: Transaction[] = [];
  let extractedSavingsTarget: number | null = null;
  let skippedRows = 0;
  const warnings: string[] = [];

  if (rows.length === 0) {
    return {
      transactions: [],
      extractedSavingsTarget: null,
      skippedRows: 0,
      rawRowCount: 0,
      warnings: ['File CSV kosong.'],
    };
  }

  // Detect header row index (usually row 0)
  let startIndex = 0;
  const firstRowJoined = (rows[0] || []).slice(0, 6).join(' ').toLowerCase();
  if (
    firstRowJoined.includes('tanggal') ||
    firstRowJoined.includes('nominal') ||
    firstRowJoined.includes('kategori')
  ) {
    startIndex = 1;
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || [];

    // 1. Scan side summary columns (H:L -> indices 7..11) for Target Tabungan
    if (row.length > 7) {
      for (let col = 7; col < Math.min(row.length - 1, 13); col++) {
        const label = String(row[col] ?? '').trim().toLowerCase();
        if (label === 'target tabungan' || label === 'target_tabungan') {
          const val = parseIndonesianNumber(row[col + 1]);
          if (val > 0) {
            extractedSavingsTarget = val;
          }
        }
      }
    }

    // 2. Skip header row or completely empty A:F rows
    if (i < startIndex) continue;

    const colA = String(row[0] ?? '').trim();
    const colB = String(row[1] ?? '').trim();
    const colC = String(row[2] ?? '').trim();
    const colD = String(row[3] ?? '').trim();
    const colE = String(row[4] ?? '').trim();
    const colF = row[5];

    if (!colA && !colB && !colC && !colD && !colE && !String(colF ?? '').trim()) {
      continue;
    }

    const parsedDate = parseDateDDMMYYYY(colA);
    const parsedType = normalizeType(colB);
    const amount = parseIndonesianNumber(colF);

    if (!parsedDate || !parsedType || amount <= 0) {
      skippedRows++;
      continue;
    }

    transactions.push({
      id: `tx-${i}-${parsedDate.iso}-${amount}`,
      sheetRow: i + 1,
      date: parsedDate.iso,
      dateDisplay: parsedDate.display,
      monthKey: parsedDate.monthKey,
      monthLabel: parsedDate.monthLabel,
      type: parsedType,
      category: normalizeCategory(colC),
      method: normalizeMethod(colD),
      description: colE || '-',
      amount,
    });
  }

  if (parsed.errors && parsed.errors.length > 0) {
    warnings.push(`Catatan parser CSV: ${parsed.errors[0].message}`);
  }

  return {
    transactions,
    extractedSavingsTarget,
    skippedRows,
    rawRowCount: rows.length,
    warnings,
  };
}

export async function fetchGoogleSheetCsv(sheetUrlOrId: string): Promise<SheetParseResult> {
  const csvUrl = buildGoogleSheetCsvUrl(sheetUrlOrId || DEFAULT_SHEET_ID);
  if (!csvUrl) {
    throw new Error('Link atau ID Google Spreadsheet tidak valid.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(csvUrl, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Gagal mengambil data Sheet (HTTP ${response.status}).`);
    }

    const text = await response.text();
    if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
      throw new Error(
        'Spreadsheet tidak bersifat publik atau memerlukan izin akses viewer.'
      );
    }

    const result = parseCsvToTransactions(text);
    if (result.transactions.length === 0) {
      throw new Error('Tidak ditemukan transaksi valid di kolom A:F spreadsheet.');
    }

    return result;
  } finally {
    clearTimeout(timeoutId);
  }
}

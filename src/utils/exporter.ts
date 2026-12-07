import * as XLSX from 'xlsx';
import { Transaction } from '../types/finance';
import {
  computeCategoryBreakdown,
  computeKpiSummary,
  computeMethodStats,
} from './analytics';
import { runForecastEngine } from './forecasting';

export function exportTransactionsToCsv(
  transactions: Transaction[],
  filename = 'FinBI-Transaksi.csv'
): void {
  const header = [
    'Tanggal',
    'Tipe Transaksi',
    'Kategori',
    'Metode Pembayaran',
    'Keterangan',
    'Nominal',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    header.join(','),
    ...transactions.map((tx) =>
      [
        escapeCsv(tx.dateDisplay),
        escapeCsv(tx.type),
        escapeCsv(tx.category),
        escapeCsv(tx.method),
        escapeCsv(tx.description),
        tx.amount,
      ].join(',')
    ),
  ];

  const blob = new Blob(['\ufeff' + lines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportWorkbookToExcel(
  transactions: Transaction[],
  savingsTarget: number,
  filename = 'FinBI-Laporan-Keuangan.xlsx'
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Transaksi
  const txRows = transactions.map((tx) => ({
    Tanggal: tx.dateDisplay,
    'Tipe Transaksi': tx.type,
    Kategori: tx.category,
    'Metode Pembayaran': tx.method,
    Keterangan: tx.description,
    Nominal: tx.amount,
  }));
  const wsTx = XLSX.utils.json_to_sheet(txRows);
  wsTx['!cols'] = [
    { wch: 13 },
    { wch: 15 },
    { wch: 16 },
    { wch: 18 },
    { wch: 32 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTx, 'Transaksi');

  // Sheet 2: Ringkasan Kategori & Bayar
  const expenseCats = computeCategoryBreakdown(transactions, 'Pengeluaran');
  const incomeCats = computeCategoryBreakdown(transactions, 'Pemasukan');
  const methods = computeMethodStats(transactions);

  const summaryRows: Array<Record<string, string | number>> = [];
  expenseCats.forEach((c) => {
    summaryRows.push({
      Kelompok: 'Pengeluaran per Kategori',
      Nama: c.category,
      'Total Nominal (Rp)': c.amount,
      'Jumlah Transaksi': c.count,
      'Rata-rata (Rp)': Math.round(c.avgAmount),
      'Porsi (%)': Number(c.percent.toFixed(2)),
    });
  });
  incomeCats.forEach((c) => {
    summaryRows.push({
      Kelompok: 'Pemasukan per Kategori',
      Nama: c.category,
      'Total Nominal (Rp)': c.amount,
      'Jumlah Transaksi': c.count,
      'Rata-rata (Rp)': Math.round(c.avgAmount),
      'Porsi (%)': Number(c.percent.toFixed(2)),
    });
  });
  methods.forEach((m) => {
    summaryRows.push({
      Kelompok: 'Metode Pembayaran (Saldo Bersih)',
      Nama: m.method,
      'Total Nominal (Rp)': m.balance,
      'Jumlah Transaksi': m.count,
      'Rata-rata (Rp)': m.count > 0 ? Math.round((m.income + m.expense) / m.count) : 0,
      'Porsi (%)': Number(m.usagePercent.toFixed(2)),
    });
  });
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 30 },
    { wch: 20 },
    { wch: 20 },
    { wch: 16 },
    { wch: 16 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Kategori & Bayar');

  // Sheet 3: Proyeksi & Tabungan
  const kpi = computeKpiSummary(transactions, savingsTarget);
  const forecastExp = runForecastEngine(transactions, 'expense', 7, 0.35, 30, 'both');
  const forecastInc = runForecastEngine(transactions, 'income', 7, 0.35, 30, 'both');

  const projRows = [
    { Metrik: 'Total Pendapatan (Rp)', Nilai: kpi.totalIncome },
    { Metrik: 'Total Pengeluaran (Rp)', Nilai: kpi.totalExpense },
    { Metrik: 'Saldo Akhir / Tabungan Terkumpul (Rp)', Nilai: kpi.netBalance },
    { Metrik: 'Target Tabungan (Rp)', Nilai: savingsTarget },
    { Metrik: 'Ketercapaian Target (%)', Nilai: Number(kpi.savingsPercent.toFixed(2)) },
    { Metrik: 'Saldo Dana (Rp)', Nilai: kpi.danaBalance },
    { Metrik: 'Saldo Cash (Rp)', Nilai: kpi.cashBalance },
    { Metrik: 'Saldo mBanking (Rp)', Nilai: kpi.mbankingBalance },
    { Metrik: 'Rasio Tabungan / Savings Rate (%)', Nilai: Number(kpi.savingsRate.toFixed(2)) },
    {
      Metrik: 'Proyeksi Pengeluaran 7 Hari (SMA N=7)',
      Nilai: Math.round(forecastExp.smaMetrics.next7DaysTotal),
    },
    {
      Metrik: 'Proyeksi Pengeluaran 30 Hari (SES α=0.35)',
      Nilai: Math.round(forecastExp.sesMetrics.next30DaysTotal),
    },
    {
      Metrik: 'Proyeksi Pemasukan 30 Hari (SES α=0.35)',
      Nilai: Math.round(forecastInc.sesMetrics.next30DaysTotal),
    },
  ];
  const wsProj = XLSX.utils.json_to_sheet(projRows);
  wsProj['!cols'] = [{ wch: 42 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsProj, 'Proyeksi & Tabungan');

  XLSX.writeFile(wb, filename);
}

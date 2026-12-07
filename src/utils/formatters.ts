const MONTH_NAMES_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export function formatIDR(amount: number, showSign = false): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  if (amount < 0) return `-Rp ${formatted}`;
  if (showSign && amount > 0) return `+Rp ${formatted}`;
  return `Rp ${formatted}`;
}

export function formatCompactIDR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace('.', ',')}M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
    return `${sign}Rp ${val}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${new Intl.NumberFormat('id-ID').format(Math.round(abs / 1_000))}rb`;
  }
  return `${sign}Rp ${new Intl.NumberFormat('id-ID').format(Math.round(abs))}`;
}

export function formatRb(amount: number): string {
  return `${new Intl.NumberFormat('id-ID').format(Math.round(amount / 1000))}rb`;
}

export function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const idx = parseInt(month, 10) - 1;
  if (isNaN(idx) || idx < 0 || idx > 11) return monthKey;
  return `${MONTH_NAMES_ID[idx]} ${year}`;
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  const idx = parseInt(m, 10) - 1;
  if (!d || isNaN(idx)) return isoDate;
  return `${parseInt(d, 10)} ${MONTH_NAMES_ID[idx]}`;
}

export const CATEGORY_COLOR_MAP: Record<string, string> = {
  'Makan/Minum': '#10B981',
  Transport: '#38BDF8',
  Kebutuhan: '#A78BFA',
  'Uang Harian': '#FBBF24',
  Job: '#34D399',
  Hiburan: '#F472B6',
  Olahraga: '#2DD4BF',
  Healing: '#FB923C',
  'Utang/Cicilan': '#F87171',
  Lainnya: '#94A3B8',
};

const FALLBACK_PALETTE = [
  '#10B981',
  '#38BDF8',
  '#A78BFA',
  '#FBBF24',
  '#F472B6',
  '#2DD4BF',
  '#FB923C',
  '#60A5FA',
  '#94A3B8',
];

export function getCategoryColor(category: string, index = 0): string {
  if (CATEGORY_COLOR_MAP[category]) return CATEGORY_COLOR_MAP[category];
  return FALLBACK_PALETTE[index % FALLBACK_PALETTE.length];
}

export function getMethodColor(method: string): string {
  const lower = method.toLowerCase();
  if (lower.includes('dana')) return '#38BDF8';
  if (lower.includes('cash') || lower.includes('tunai')) return '#FBBF24';
  if (lower.includes('mbanking') || lower.includes('qris') || lower.includes('bank')) return '#10B981';
  return '#A78BFA';
}

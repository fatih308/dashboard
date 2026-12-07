import React from 'react';
import { formatIDR } from '../../utils/formatters';

interface PayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

interface DarkTooltipProps {
  active?: boolean;
  payload?: PayloadItem[];
  label?: string;
  valueFormatter?: (val: number, name?: string) => string;
}

export const DarkGlassTooltip: React.FC<DarkTooltipProps> = ({
  active,
  payload,
  label,
  valueFormatter = (v) => formatIDR(v),
}) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl bg-[#0F1716]/95 backdrop-blur-md border border-[#1E2E2B] px-3.5 py-2.5 shadow-2xl min-w-[170px]">
      {label && (
        <p className="text-xs font-semibold text-slate-300 border-b border-[#1E2E2B] pb-1.5 mb-2">
          {label}
        </p>
      )}
      <div className="space-y-1.5">
        {payload.map((entry, idx) => {
          if (entry.value === null || entry.value === undefined) return null;
          return (
            <div
              key={`${entry.name}-${idx}`}
              className="flex items-center justify-between gap-4 text-xs"
            >
              <span className="flex items-center gap-2 text-slate-300">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || '#10B981' }}
                />
                {entry.name}
              </span>
              <span className="font-mono font-semibold text-slate-100 tabular-nums">
                {valueFormatter(Number(entry.value), entry.name)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

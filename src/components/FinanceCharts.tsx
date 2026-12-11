import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';
import type { CashTransaction } from '../types';
import { formatMonthLabel, formatRupiah } from '../utils/format';

interface FinanceChartsProps {
  transactions: CashTransaction[];
  selectedMonth: string;
  onSelectMonth?: (monthKey: string) => void;
}

type ChartMode = 'bar' | 'trend';
type RangeMode = '6m' | '12m' | 'all';

interface MonthlySeriesPoint {
  month: string;
  shortLabel: string;
  fullLabel: string;
  income: number;
  expense: number;
  net: number;
  cumulativeBalance: number;
}

interface CustomTooltipPayloadItem {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
  payload?: MonthlySeriesPoint;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const CAT_LABELS: Record<string, string> = {
  iuran_warga: 'Iuran Warga',
  sumbangan: 'Sumbangan',
  keamanan: 'Keamanan',
  kebersihan: 'Kebersihan',
  sosial: 'Sosial',
  fasilitas: 'Fasilitas',
  kegiatan: 'Kegiatan',
};

const EXPENSE_COLORS = [
  '#059669',
  '#D97706',
  '#0284C7',
  '#7C3AED',
  '#DC2626',
  '#0D9488',
  '#4F46E5',
];

function formatShortMonth(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [y, m] = monthKey.split('-');
  const idx = Number(m) - 1;
  return `${SHORT_MONTHS[idx] ?? m} '${y.slice(2)}`;
}

function addMonths(monthKey: string, delta: number): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [yStr, mStr] = monthKey.split('-');
  const totalMonths = Number(yStr) * 12 + (Number(mStr) - 1) + delta;
  const nextY = Math.floor(totalMonths / 12);
  const nextM = (totalMonths % 12) + 1;
  return `${nextY}-${String(nextM).padStart(2, '0')}`;
}

function monthDiff(startKey: string, endKey: string): number {
  const [sy, sm] = startKey.split('-').map(Number);
  const [ey, em] = endKey.split('-').map(Number);
  return (ey - sy) * 12 + (em - sm);
}

function formatCompactRupiah(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs === 0) return 'Rp 0';
  if (abs >= 1_000_000_000) {
    const num = abs / 1_000_000_000;
    return `${sign}Rp ${Number.isInteger(num) ? num : num.toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000_000) {
    const num = abs / 1_000_000;
    return `${sign}Rp ${Number.isInteger(num) ? num : num.toFixed(1).replace('.', ',')}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}Rp ${abs}`;
}

const CashflowTooltip: React.FC<{
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-lg px-3.5 py-2.5 text-xs backdrop-blur-sm min-w-[210px]">
      <div className="font-semibold text-slate-900 dark:text-slate-100 pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800">
        {point.fullLabel}
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-400" />
            Pemasukan
          </span>
          <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
            +{formatRupiah(point.income)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-xs bg-amber-600 dark:bg-amber-400" />
            Pengeluaran
          </span>
          <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-400">
            -{formatRupiah(point.expense)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 mt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">Surplus / Defisit</span>
          <span
            className={`font-mono-num font-semibold ${
              point.net >= 0
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {point.net > 0 ? '+' : ''}
            {formatRupiah(point.net)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Saldo Kumulatif</span>
          <span className="font-mono-num font-semibold text-sky-700 dark:text-sky-400">
            {formatRupiah(point.cumulativeBalance)}
          </span>
        </div>
      </div>
    </div>
  );
};

const ExpenseTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: { label: string; amount: number; pct: number; color: string };
  }>;
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-lg px-3 py-2 text-xs backdrop-blur-sm">
      <div className="font-semibold text-slate-900 dark:text-slate-100">{item.label}</div>
      <div className="font-mono-num text-slate-700 dark:text-slate-200 mt-0.5">
        {formatRupiah(item.amount)} ({item.pct}%)
      </div>
    </div>
  );
};

export const FinanceCharts: React.FC<FinanceChartsProps> = ({
  transactions,
  selectedMonth,
  onSelectMonth,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('bar');
  const [rangeMode, setRangeMode] = useState<RangeMode>('6m');

  const fullTimeline = useMemo<MonthlySeriesPoint[]>(() => {
    const byMonth = new Map<string, { income: number; expense: number }>();
    const validMonths: string[] = [];

    transactions.forEach((t) => {
      if (!/^\d{4}-\d{2}$/.test(t.month)) return;
      validMonths.push(t.month);
      const cur = byMonth.get(t.month) || { income: 0, expense: 0 };
      if (t.type === 'income') cur.income += t.amount;
      else cur.expense += t.amount;
      byMonth.set(t.month, cur);
    });

    const anchorValid = /^\d{4}-\d{2}$/.test(selectedMonth)
      ? selectedMonth
      : validMonths[0] || '2026-01';

    const allKnown = [...validMonths, anchorValid].sort((a, b) => a.localeCompare(b));
    const earliest = allKnown[0] || anchorValid;
    const latest = allKnown[allKnown.length - 1] || anchorValid;

    // Ensure at least a continuous 12-month span backward from latest so 6m/12m ranges are smooth
    const minWindowStart = addMonths(latest, -11);
    const timelineStart = earliest.localeCompare(minWindowStart) < 0 ? earliest : minWindowStart;
    const totalMonths = Math.min(60, Math.max(1, monthDiff(timelineStart, latest) + 1));

    const points: MonthlySeriesPoint[] = [];
    let runningBalance = 0;

    for (let i = 0; i < totalMonths; i++) {
      const m = addMonths(timelineStart, i);
      const val = byMonth.get(m) || { income: 0, expense: 0 };
      const net = val.income - val.expense;
      runningBalance += net;
      points.push({
        month: m,
        shortLabel: formatShortMonth(m),
        fullLabel: formatMonthLabel(m),
        income: val.income,
        expense: val.expense,
        net,
        cumulativeBalance: runningBalance,
      });
    }

    return points;
  }, [transactions, selectedMonth]);

  const visibleSeries = useMemo(() => {
    if (rangeMode === 'all') {
      const firstTxMonth = transactions
        .map((t) => t.month)
        .filter((m) => /^\d{4}-\d{2}$/.test(m))
        .sort()[0];
      if (!firstTxMonth) return fullTimeline.slice(-6);
      const startBound =
        firstTxMonth.localeCompare(selectedMonth) < 0 ? firstTxMonth : selectedMonth;
      return fullTimeline.filter((p) => p.month.localeCompare(startBound) >= 0);
    }

    const windowSize = rangeMode === '12m' ? 12 : 6;
    if (fullTimeline.length <= windowSize) return fullTimeline;

    const selectedIdx = fullTimeline.findIndex((p) => p.month === selectedMonth);
    if (selectedIdx === -1) return fullTimeline.slice(-windowSize);

    let endIdx = fullTimeline.length - 1;
    let startIdx = Math.max(0, endIdx - windowSize + 1);
    if (selectedIdx < startIdx) {
      startIdx = selectedIdx;
      endIdx = Math.min(fullTimeline.length - 1, startIdx + windowSize - 1);
    }
    return fullTimeline.slice(startIdx, endIdx + 1);
  }, [fullTimeline, rangeMode, selectedMonth, transactions]);

  const periodTotals = useMemo(() => {
    return visibleSeries.reduce(
      (acc, p) => {
        acc.income += p.income;
        acc.expense += p.expense;
        return acc;
      },
      { income: 0, expense: 0 },
    );
  }, [visibleSeries]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    transactions
      .filter((t) => t.month === selectedMonth && t.type === 'expense')
      .forEach((t) => {
        map.set(t.category, (map.get(t.category) || 0) + t.amount);
      });
    const total = Array.from(map.values()).reduce((s, n) => s + n, 0) || 1;
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([cat, amount], index) => ({
        cat,
        label: CAT_LABELS[cat] || cat,
        amount,
        pct: Math.round((amount / total) * 100),
        color: EXPENSE_COLORS[index % EXPENSE_COLORS.length],
      }));
  }, [transactions, selectedMonth]);

  const handleChartClick = (state: unknown) => {
    if (!onSelectMonth || !state || typeof state !== 'object') return;
    const s = state as {
      activePayload?: Array<{ payload?: MonthlySeriesPoint }>;
    };
    const clickedMonth = s.activePayload?.[0]?.payload?.month;
    if (clickedMonth) {
      onSelectMonth(clickedMonth);
    }
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Monthly Cashflow Trend (Recharts) */}
      <div className="lg:col-span-7 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 flex flex-col justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Tren Pemasukan &amp; Pengeluaran Kas RT 32
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Perbandingan arus kas per bulan · {onSelectMonth ? 'Klik bulan pada grafik untuk filter mutasi' : 'Sinkron otomatis dari buku kas'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Chart Mode Toggle */}
            <div
              role="group"
              aria-label="Pilih mode tampilan grafik"
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80"
            >
              <button
                type="button"
                onClick={() => setChartMode('bar')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'bar'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Batang</span>
              </button>
              <button
                type="button"
                onClick={() => setChartMode('trend')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'trend'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Tren Area</span>
              </button>
            </div>

            {/* Period Window Toggle */}
            <div
              role="group"
              aria-label="Pilih rentang bulan grafik"
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80"
            >
              {(
                [
                  { id: '6m', label: '6 Bln' },
                  { id: '12m', label: '12 Bln' },
                  { id: 'all', label: 'Semua' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRangeMode(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    rangeMode === opt.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clean Unboxed Legend & Period Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800/80 pb-3">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500" />
              <span>Pemasukan</span>
              <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                {formatRupiah(periodTotals.income)}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 dark:bg-amber-500" />
              <span>Pengeluaran</span>
              <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-400">
                {formatRupiah(periodTotals.expense)}
              </span>
            </span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Periode aktif: <strong className="text-slate-800 dark:text-slate-200">{formatMonthLabel(selectedMonth)}</strong>
          </span>
        </div>

        {/* Interactive Recharts Canvas */}
        <div className="w-full h-[270px] min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'bar' ? (
              <BarChart
                data={visibleSeries}
                margin={{ top: 10, right: 8, left: 4, bottom: 4 }}
                barGap={4}
                onClick={handleChartClick}
                className={onSelectMonth ? 'cursor-pointer' : undefined}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  tickFormatter={formatCompactRupiah}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <ReferenceLine y={0} stroke="#94a3b8" strokeOpacity={0.35} />
                <Tooltip
                  content={<CashflowTooltip />}
                  cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                />
                <Bar
                  dataKey="income"
                  name="Pemasukan"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                >
                  {visibleSeries.map((entry) => (
                    <Cell
                      key={`inc-${entry.month}`}
                      fill={entry.month === selectedMonth ? '#059669' : '#10B981'}
                      fillOpacity={entry.month === selectedMonth ? 1 : 0.72}
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="expense"
                  name="Pengeluaran"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                >
                  {visibleSeries.map((entry) => (
                    <Cell
                      key={`exp-${entry.month}`}
                      fill={entry.month === selectedMonth ? '#D97706' : '#F59E0B'}
                      fillOpacity={entry.month === selectedMonth ? 1 : 0.72}
                    />
                  ))}
                </Bar>
              </BarChart>
            ) : (
              <AreaChart
                data={visibleSeries}
                margin={{ top: 10, right: 8, left: 4, bottom: 4 }}
                onClick={handleChartClick}
                className={onSelectMonth ? 'cursor-pointer' : undefined}
              >
                <defs>
                  <linearGradient id="rt32IncomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="rt32ExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  tickFormatter={formatCompactRupiah}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip content={<CashflowTooltip />} />
                <Area
                  type="monotone"
                  dataKey="income"
                  name="Pemasukan"
                  stroke="#059669"
                  strokeWidth={2.25}
                  fill="url(#rt32IncomeGrad)"
                  activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff', fill: '#059669' }}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Pengeluaran"
                  stroke="#D97706"
                  strokeWidth={2.25}
                  fill="url(#rt32ExpenseGrad)"
                  activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff', fill: '#D97706' }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Expense Breakdown (Recharts Donut + Tabular Breakdown) */}
      <div className="lg:col-span-5 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 flex flex-col justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Alokasi Pengeluaran ({formatMonthLabel(selectedMonth)})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Distribusi penggunaan dana kas RT per sektor
          </p>
        </div>

        {categoryBreakdown.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            Belum ada catatan pengeluaran pada periode {formatMonthLabel(selectedMonth)}.
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-center gap-4">
            <div className="w-full h-[155px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="amount"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={68}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {categoryBreakdown.map((item) => (
                      <Cell key={item.cat} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<ExpenseTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5">
              {categoryBreakdown.map((item) => (
                <div key={item.cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="inline-flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 min-w-0 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="font-mono-num text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                      {formatRupiah(item.amount)} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

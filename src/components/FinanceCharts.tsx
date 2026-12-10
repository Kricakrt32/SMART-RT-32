import React, { useMemo } from 'react';
import type { CashTransaction } from '../types';
import { formatMonthLabel, formatRupiah } from '../utils/format';

interface FinanceChartsProps {
  transactions: CashTransaction[];
  selectedMonth: string;
}

const CAT_LABELS: Record<string, string> = {
  iuran_warga: 'Iuran Warga',
  sumbangan: 'Sumbangan',
  keamanan: 'Keamanan',
  kebersihan: 'Kebersihan',
  sosial: 'Sosial',
  fasilitas: 'Fasilitas',
  kegiatan: 'Kegiatan',
};

export const FinanceCharts: React.FC<FinanceChartsProps> = ({
  transactions,
  selectedMonth,
}) => {
  const monthlySeries = useMemo(() => {
    const byMonth = new Map<string, { income: number; expense: number }>();
    transactions.forEach((t) => {
      const cur = byMonth.get(t.month) || { income: 0, expense: 0 };
      if (t.type === 'income') cur.income += t.amount;
      else cur.expense += t.amount;
      byMonth.set(t.month, cur);
    });
    if (!byMonth.has(selectedMonth)) {
      byMonth.set(selectedMonth, { income: 0, expense: 0 });
    }
    const sorted = Array.from(byMonth.entries()).sort(([a], [b]) => a.localeCompare(b));
    let sliced = sorted.slice(-6);
    if (!sliced.some(([m]) => m === selectedMonth)) {
      const selEntry = sorted.find(([m]) => m === selectedMonth);
      if (selEntry) {
        sliced = [selEntry, ...sorted.filter(([m]) => m !== selectedMonth).slice(-5)].sort(([a], [b]) =>
          a.localeCompare(b),
        );
      }
    }
    return sliced.map(([month, vals]) => ({ month, ...vals }));
  }, [transactions, selectedMonth]);

  const maxMonthlyVal = useMemo(() => {
    const max = Math.max(
      1,
      ...monthlySeries.flatMap((m) => [m.income, m.expense]),
    );
    return max;
  }, [monthlySeries]);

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
      .map(([cat, amount]) => ({
        cat,
        label: CAT_LABELS[cat] || cat,
        amount,
        pct: Math.round((amount / total) * 100),
      }));
  }, [transactions, selectedMonth]);

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Monthly Cashflow Comparison */}
      <div className="lg:col-span-7 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Grafik Arus Kas Bulanan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Perbandingan pemasukan dan pengeluaran real-time per periode
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500" />
              Pemasukan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 dark:bg-amber-500" />
              Pengeluaran
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 items-end pt-2 min-h-[170px]">
          {monthlySeries.map((item) => {
            const incH = item.income > 0 ? Math.max(8, Math.round((item.income / maxMonthlyVal) * 116)) : 2;
            const expH = item.expense > 0 ? Math.max(8, Math.round((item.expense / maxMonthlyVal) * 116)) : 2;
            const isSelected = item.month === selectedMonth;
            return (
              <div
                key={item.month}
                className={`min-w-0 p-2 rounded-lg border transition-colors ${
                  isSelected
                    ? 'border-emerald-700/40 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-transparent'
                }`}
              >
                <div className="h-32 flex items-end justify-center gap-1.5">
                  <div
                    title={`Pemasukan: ${formatRupiah(item.income)}`}
                    className={`w-3.5 rounded-t-sm bg-emerald-600 dark:bg-emerald-500 transition-all ${
                      item.income === 0 ? 'opacity-25' : ''
                    }`}
                    style={{ height: `${incH}px` }}
                  />
                  <div
                    title={`Pengeluaran: ${formatRupiah(item.expense)}`}
                    className={`w-3.5 rounded-t-sm bg-amber-600 dark:bg-amber-500 transition-all ${
                      item.expense === 0 ? 'opacity-25' : ''
                    }`}
                    style={{ height: `${expH}px` }}
                  />
                </div>
                <div className="mt-2.5 text-center min-w-0">
                  <div className="text-[11px] font-mono-num font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {item.month}
                  </div>
                  <div className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 truncate">
                    {formatRupiah(item.income - item.expense)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expense Breakdown */}
      <div className="lg:col-span-5 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Alokasi Pengeluaran ({formatMonthLabel(selectedMonth)})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Distribusi penggunaan dana kas RT per sektor
          </p>
        </div>

        {categoryBreakdown.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            Belum ada catatan pengeluaran pada periode {formatMonthLabel(selectedMonth)}.
          </div>
        ) : (
          <div className="space-y-3.5">
            {categoryBreakdown.map((item) => (
              <div key={item.cat} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {item.label}
                  </span>
                  <span className="font-mono-num text-slate-600 dark:text-slate-300">
                    {formatRupiah(item.amount)} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-700 dark:bg-emerald-500 transition-all"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonthLabel, getCurrentMonthKey } from '../utils/format';

interface MonthYearPickerProps {
  value: string;
  onChange: (nextMonthKey: string) => void;
  availableYears?: number[];
  ariaLabel?: string;
  align?: 'left' | 'right' | 'auto-header';
}

const MONTHS_ID = [
  { num: '01', short: 'Jan', full: 'Januari' },
  { num: '02', short: 'Feb', full: 'Februari' },
  { num: '03', short: 'Mar', full: 'Maret' },
  { num: '04', short: 'Apr', full: 'April' },
  { num: '05', short: 'Mei', full: 'Mei' },
  { num: '06', short: 'Jun', full: 'Juni' },
  { num: '07', short: 'Jul', full: 'Juli' },
  { num: '08', short: 'Agu', full: 'Agustus' },
  { num: '09', short: 'Sep', full: 'September' },
  { num: '10', short: 'Okt', full: 'Oktober' },
  { num: '11', short: 'Nov', full: 'November' },
  { num: '12', short: 'Des', full: 'Desember' },
];

export const MonthYearPicker: React.FC<MonthYearPickerProps> = ({
  value,
  onChange,
  availableYears = [],
  ariaLabel = 'Pilih bulan dan tahun',
  align = 'auto-header',
}) => {
  const currentMonthKey = getCurrentMonthKey();
  const parsedYear = Number((value || currentMonthKey).split('-')[0]) || new Date().getFullYear();

  const [open, setOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(parsedYear);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPickerYear(parsedYear);
  }, [parsedYear]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const yearOptions = useMemo(() => {
    const nowYear = new Date().getFullYear();
    const set = new Set<number>([pickerYear, parsedYear, nowYear]);
    for (let y = nowYear - 5; y <= nowYear + 3; y += 1) {
      set.add(y);
    }
    availableYears.forEach((y) => {
      if (Number.isFinite(y) && y >= 2000 && y <= 2100) set.add(y);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [availableYears, pickerYear, parsedYear]);

  const handleSelectMonth = (mm: string) => {
    onChange(`${pickerYear}-${mm}`);
    setOpen(false);
  };

  const alignClass =
    align === 'right'
      ? 'right-0'
      : align === 'left'
        ? 'left-0'
        : 'left-0 md:left-auto md:right-0';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => {
          setPickerYear(parsedYear);
          setOpen((v) => !v);
        }}
        className="inline-flex items-center justify-between gap-2 h-9 px-3.5 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:border-emerald-600 dark:hover:border-emerald-500 transition-colors whitespace-nowrap shrink-0 leading-none"
      >
        <Calendar className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
        <span>{formatMonthLabel(value || currentMonthKey)}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pemilih Bulan dan Tahun"
          className={`absolute top-full mt-2 ${alignClass} z-40 w-72 p-3.5 rounded-xl bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-700 shadow-xl space-y-3`}
        >
          {/* Kontrol Tahun */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPickerYear((y) => Math.max(2000, y - 1))}
              aria-label="Tahun sebelumnya"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <select
              aria-label="Pilih tahun"
              value={pickerYear}
              onChange={(e) => setPickerYear(Number(e.target.value))}
              className="flex-1 h-8 px-2.5 text-xs font-mono-num font-bold text-center rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setPickerYear((y) => Math.min(2100, y + 1))}
              aria-label="Tahun berikutnya"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Grid 12 Bulan */}
          <div className="grid grid-cols-3 gap-1.5">
            {MONTHS_ID.map((m) => {
              const key = `${pickerYear}-${m.num}`;
              const isSelected = key === value;
              const isCurrent = key === currentMonthKey;
              return (
                <button
                  key={m.num}
                  type="button"
                  title={`${m.full} ${pickerYear}`}
                  onClick={() => handleSelectMonth(m.num)}
                  className={`h-8 px-2 text-xs rounded-lg font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#064E3B] text-white font-semibold shadow-xs'
                      : isCurrent
                        ? 'border border-emerald-500/70 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70'
                        : 'text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {m.short}
                </button>
              );
            })}
          </div>

          {/* Footer Cepat */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onChange(currentMonthKey);
                setOpen(false);
              }}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

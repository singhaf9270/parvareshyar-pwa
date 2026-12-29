import React, { useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  JALALI_MONTHS,
  WEEKDAYS_SHORT,
  formatJalaliISO,
  formatJalaliReadable,
  getJalaliMonthGrid,
  getTodayJalali,
  parseJalaliISO,
  toPersianDigits,
} from '../../core/jalali/jalali';

interface JalaliDatePickerProps {
  value: string; // YYYY/MM/DD
  onChange: (val: string) => void;
  label?: string;
  required?: boolean;
}

export const JalaliDatePicker: React.FC<JalaliDatePickerProps> = ({
  value,
  onChange,
  label,
  required,
}) => {
  const initial = parseJalaliISO(value) ?? getTodayJalali();
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initial.jy);
  const [viewMonth, setViewMonth] = useState(initial.jm);

  const cells = getJalaliMonthGrid(viewYear, viewMonth);

  const prevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectToday = () => {
    const t = getTodayJalali();
    setViewYear(t.jy);
    setViewMonth(t.jm);
    onChange(formatJalaliISO(t));
    setOpen(false);
  };

  return (
    <div className="relative">
      {label && (
        <label className="label-text">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="input-field flex items-center justify-between text-right"
      >
        <span className={value ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'}>
          {value ? `${formatJalaliReadable(value)} (${toPersianDigits(value)})` : 'انتخاب تاریخ شمسی'}
        </span>
        <CalendarIcon className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute z-40 mt-2 right-0 w-72 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={prevMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="ماه قبل"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {JALALI_MONTHS[viewMonth - 1]} {toPersianDigits(viewYear)}
            </div>
            <button
              type="button"
              onClick={nextMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="ماه بعد"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-1">
            {WEEKDAYS_SHORT.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const selected = cell.iso === value;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                  className={`h-8 rounded-lg text-xs font-medium transition-all ${
                    selected
                      ? 'bg-brand-700 text-white font-bold shadow-sm'
                      : cell.isToday
                        ? 'bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 border border-brand-300 dark:border-brand-700'
                        : cell.isCurrentMonth
                          ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          : 'text-slate-300 dark:text-slate-600'
                  }`}
                >
                  {toPersianDigits(cell.jd)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={selectToday}
              className="text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline"
            >
              امروز
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { db } from '../../core/db/database';
import {
  exportOccasionsBankJson,
  importExternalOccasionsBank,
  mergeOccasions,
  syncOccasionsBankFromPublic,
} from '../../core/storage/occasionsManager';
import {
  JALALI_MONTHS,
  WEEKDAYS_FULL,
  formatJalaliISO,
  formatJalaliReadable,
  generateId,
  getJalaliMonthGrid,
  getTodayJalali,
  getTodayJalaliString,
  toPersianDigits,
} from '../../core/jalali/jalali';
import { useToast } from '../../core/hooks/useToast';
import { Modal } from '../../shared/components/Modal';
import type { MergedOccasion, OccasionCategory } from '../../core/types';
import type { ModuleProps } from '../../core/types/module';

const CATEGORY_META: Record<OccasionCategory, { label: string; color: string }> = {
  national: { label: 'ملی', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' },
  religious: { label: 'مذهبی', color: 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300' },
  cultural: { label: 'فرهنگی', color: 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-300' },
  educational: { label: 'علمی و آموزشی', color: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300' },
  school: { label: 'مدرسه و پرورشی', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' },
  custom: { label: 'اختصاصی مدرسه', color: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300' },
};

export const CalendarModule: React.FC<ModuleProps> = ({ onNavigate }) => {
  const { showToast } = useToast();
  const today = getTodayJalali();
  const [viewYear, setViewYear] = useState(today.jy);
  const [viewMonth, setViewMonth] = useState(today.jm);
  const [selectedIso, setSelectedIso] = useState(getTodayJalaliString());
  const [showDisabled, setShowDisabled] = useState(false);

  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [editingOccasion, setEditingOccasion] = useState<MergedOccasion | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formMonth, setFormMonth] = useState(viewMonth);
  const [formDay, setFormDay] = useState(1);
  const [formCategory, setFormCategory] = useState<OccasionCategory>('custom');
  const [formRecurring, setFormRecurring] = useState(true);
  const [formDescription, setFormDescription] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const settings = useLiveQuery(() => db.settings.get('default'));
  const baseOccasions = useLiveQuery(() => db.baseOccasions.toArray()) ?? [];
  const overrides = useLiveQuery(() => db.occasionOverrides.toArray()) ?? [];
  const customOccasions = useLiveQuery(() => db.customOccasions.toArray()) ?? [];
  const activities = useLiveQuery(() => db.activities.toArray()) ?? [];

  const mergedOccasions = useMemo(
    () => mergeOccasions(baseOccasions, overrides, customOccasions, viewYear),
    [baseOccasions, overrides, customOccasions, viewYear]
  );

  const cells = useMemo(() => getJalaliMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const occasionsByMonthDay = useMemo(() => {
    const map = new Map<string, MergedOccasion[]>();
    for (const occ of mergedOccasions) {
      if (occ.disabled && !showDisabled) continue;
      const key = `${occ.month}-${occ.day}`;
      const list = map.get(key) ?? [];
      list.push(occ);
      map.set(key, list);
    }
    return map;
  }, [mergedOccasions, showDisabled]);

  const activitiesByIso = useMemo(() => {
    const map = new Map<string, typeof activities>();
    for (const act of activities) {
      const list = map.get(act.date) ?? [];
      list.push(act);
      map.set(act.date, list);
    }
    return map;
  }, [activities]);

  const selectedCell = cells.find((c) => c.iso === selectedIso) ?? {
    jy: viewYear,
    jm: viewMonth,
    jd: 1,
    iso: selectedIso,
  };
  const selectedOccasions = occasionsByMonthDay.get(`${selectedCell.jm}-${selectedCell.jd}`) ?? [];
  const selectedActivities = activitiesByIso.get(selectedIso) ?? [];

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

  const goToday = () => {
    const t = getTodayJalali();
    setViewYear(t.jy);
    setViewMonth(t.jm);
    setSelectedIso(formatJalaliISO(t));
  };

  const openAddCustom = () => {
    setEditingOccasion(null);
    setFormTitle('');
    setFormMonth(selectedCell.jm);
    setFormDay(selectedCell.jd);
    setFormCategory('custom');
    setFormRecurring(true);
    setFormDescription('');
    setFormNotes('');
    setCustomModalOpen(true);
  };

  const openEditOccasion = (occ: MergedOccasion) => {
    setEditingOccasion(occ);
    setFormTitle(occ.title);
    setFormMonth(occ.month);
    setFormDay(occ.day);
    setFormCategory(occ.category);
    setFormRecurring(!occ.year);
    setFormDescription(occ.description);
    setFormNotes(occ.notes);
    setCustomModalOpen(true);
  };

  const saveOccasion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    if (editingOccasion && editingOccasion.source === 'bank') {
      await db.occasionOverrides.put({
        id: editingOccasion.id,
        customTitle: formTitle.trim(),
        customMonth: formMonth,
        customDay: formDay,
        customDescription: formDescription.trim(),
        notes: formNotes.trim(),
        disabled: editingOccasion.disabled,
        updatedAt: new Date().toISOString(),
      });
      showToast('ویرایش اختصاصی شما ذخیره شد (بانک اصلی دست‌نخورده باقی ماند)');
    } else if (editingOccasion && editingOccasion.source === 'custom') {
      await db.customOccasions.update(editingOccasion.id, {
        title: formTitle.trim(),
        month: formMonth,
        day: formDay,
        year: formRecurring ? undefined : viewYear,
        category: formCategory,
        description: formDescription.trim(),
        notes: formNotes.trim(),
      });
      showToast('مناسبت اختصاصی مدرسه ویرایش شد');
    } else {
      await db.customOccasions.put({
        id: generateId('occ'),
        title: formTitle.trim(),
        month: formMonth,
        day: formDay,
        year: formRecurring ? undefined : viewYear,
        category: formCategory,
        description: formDescription.trim(),
        notes: formNotes.trim(),
        createdAt: new Date().toISOString(),
      });
      showToast('مناسبت جدید مدرسه ثبت شد');
    }
    setCustomModalOpen(false);
  };

  const toggleDisableBankOccasion = async (occ: MergedOccasion) => {
    const existing = await db.occasionOverrides.get(occ.id);
    await db.occasionOverrides.put({
      ...(existing ?? { id: occ.id }),
      disabled: !occ.disabled,
      updatedAt: new Date().toISOString(),
    });
    showToast(occ.disabled ? 'مناسبت دوباره فعال شد' : 'مناسبت غیرفعال شد');
  };

  const resetBankOverride = async (id: string) => {
    await db.occasionOverrides.delete(id);
    showToast('تغییرات شخصی این مناسبت به حالت پیش‌فرض بانک بازگردانده شد');
  };

  const deleteCustomOccasion = async (id: string) => {
    await db.customOccasions.delete(id);
    showToast('مناسبت اختصاصی حذف شد');
  };

  const handleImportBankFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importExternalOccasionsBank(text);
      showToast(
        `بانک نسخه ${res.version} با ${toPersianDigits(res.importedCount)} مناسبت به‌روز شد. (${toPersianDigits(res.preservedOverrides)} ویرایش و ${toPersianDigits(res.preservedCustom)} مناسبت اختصاصی حفظ شدند)`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در خواندن فایل بانک', 'error');
    }
    e.target.value = '';
  };

  const handleExportBank = async () => {
    const json = await exportOccasionsBankJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `occasions-bank-${settings?.occasionsBankVersion || 'export'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('فایل مستقل بانک مناسبت‌ها دانلود شد');
  };

  const handleResyncDefaultBank = async () => {
    const res = await syncOccasionsBankFromPublic();
    showToast(`بانک پایه (${toPersianDigits(res.count)} مناسبت) همگام‌سازی شد و تغییرات شما حفظ گردید.`);
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={prevMonth} className="btn-secondary !px-3" aria-label="ماه قبل">
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="min-w-[150px] text-center font-black text-base sm:text-lg text-slate-900 dark:text-white">
            {JALALI_MONTHS[viewMonth - 1]} {toPersianDigits(viewYear)}
          </div>
          <button onClick={nextMonth} className="btn-secondary !px-3" aria-label="ماه بعد">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={goToday} className="btn-secondary text-xs">
            امروز
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowDisabled((s) => !s)}
            className="btn-secondary text-xs"
          >
            {showDisabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            {showDisabled ? 'نمایش غیرفعال‌ها: روشن' : 'مناسبت‌های غیرفعال'}
          </button>
          <button onClick={() => setBankModalOpen(true)} className="btn-secondary text-xs">
            <RefreshCw className="w-4 h-4" />
            مدیریت بانک مناسبت‌ها
          </button>
          <button onClick={openAddCustom} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            مناسبت جدید مدرسه
          </button>
        </div>
      </div>

      {/* Main Grid + Day Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Calendar Grid */}
        <div className="lg:col-span-8 glass-card p-4">
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-bold text-slate-500 pb-3 border-b border-slate-100 dark:border-slate-800">
            {WEEKDAYS_FULL.map((w, idx) => (
              <div key={w} className={idx === 6 ? 'text-rose-500' : ''}>
                <span className="hidden sm:inline">{w}</span>
                <span className="sm:hidden">{w.slice(0, 1)}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 mt-3">
            {cells.map((cell) => {
              const dayOccs = occasionsByMonthDay.get(`${cell.jm}-${cell.jd}`) ?? [];
              const dayActs = activitiesByIso.get(cell.iso) ?? [];
              const isSelected = cell.iso === selectedIso;
              const hasHoliday = cell.weekday === 6 || dayOccs.some((o) => o.isHoliday && !o.disabled);

              return (
                <button
                  key={cell.iso}
                  onClick={() => {
                    setSelectedIso(cell.iso);
                    if (!cell.isCurrentMonth) {
                      setViewYear(cell.jy);
                      setViewMonth(cell.jm);
                    }
                  }}
                  className={`min-h-[72px] sm:min-h-[92px] p-1.5 sm:p-2 rounded-2xl border text-right flex flex-col justify-between transition-all ${
                    isSelected
                      ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/50 ring-2 ring-brand-500/30'
                      : cell.isToday
                        ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/30'
                        : cell.isCurrentMonth
                          ? 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                          : 'border-transparent bg-slate-50/60 dark:bg-slate-950/40 opacity-45'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs sm:text-sm font-bold ${
                        hasHoliday ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {toPersianDigits(cell.jd)}
                    </span>
                    {cell.isToday && (
                      <span className="w-2 h-2 rounded-full bg-amber-500" title="امروز" />
                    )}
                  </div>

                  <div className="space-y-1 w-full overflow-hidden">
                    {dayOccs.slice(0, 2).map((o) => (
                      <div
                        key={o.id}
                        className={`text-[10px] px-1.5 py-0.5 rounded-md truncate font-medium ${
                          o.disabled
                            ? 'bg-slate-200 text-slate-500 line-through'
                            : o.source === 'custom'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                              : 'bg-brand-100/80 text-brand-800 dark:bg-brand-900/60 dark:text-brand-200'
                        }`}
                      >
                        {o.title}
                      </div>
                    ))}
                    {dayActs.length > 0 && (
                      <div className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200 font-bold truncate">
                        {toPersianDigits(dayActs.length)} فعالیت
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Details Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-card p-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <div>
                <h3 className="font-black text-base text-slate-900 dark:text-white">
                  {formatJalaliReadable(selectedIso)}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{toPersianDigits(selectedIso)}</p>
              </div>
              <button
                onClick={() =>
                  onNavigate({
                    moduleId: 'activities',
                    action: 'new',
                    prefill: { date: selectedIso },
                  })
                }
                className="btn-primary !py-2 !px-3 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                فعالیت این روز
              </button>
            </div>

            {/* Occasions on this day */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-500">مناسبت‌های این تاریخ</div>
              {selectedOccasions.length === 0 ? (
                <p className="text-xs text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl">
                  مناسبتی برای این روز ثبت نشده است.
                </p>
              ) : (
                selectedOccasions.map((occ) => (
                  <div
                    key={occ.id}
                    className={`p-3.5 rounded-2xl border ${
                      occ.disabled
                        ? 'bg-slate-50 dark:bg-slate-900 border-dashed border-slate-300 opacity-60'
                        : 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold mb-1.5 ${CATEGORY_META[occ.category].color}`}
                        >
                          {CATEGORY_META[occ.category].label}
                        </span>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                          {occ.title}
                        </h4>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => openEditOccasion(occ)}
                          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-500"
                          title="ویرایش"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {occ.source === 'bank' ? (
                          <>
                            <button
                              onClick={() => toggleDisableBankOccasion(occ)}
                              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-500"
                              title={occ.disabled ? 'فعال‌سازی' : 'غیرفعال‌سازی'}
                            >
                              {occ.disabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            {occ.isModified && (
                              <button
                                onClick={() => resetBankOverride(occ.id)}
                                className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-amber-600"
                                title="بازگشت به پیش‌فرض بانک"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            onClick={() => deleteCustomOccasion(occ.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600"
                            title="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {occ.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        {occ.description}
                      </p>
                    )}

                    {occ.notes && (
                      <div className="mt-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-[11px] text-amber-900 dark:text-amber-200">
                        یادداشت شما: {occ.notes}
                      </div>
                    )}

                    {occ.suggestedActivities.length > 0 && (
                      <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-700">
                        <div className="text-[11px] font-bold text-slate-500 mb-1.5">
                          پیشنهاد اجرای برنامه (کلیک برای ثبت سریع):
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {occ.suggestedActivities.map((sug) => (
                            <button
                              key={sug}
                              onClick={() =>
                                onNavigate({
                                  moduleId: 'activities',
                                  action: 'new',
                                  prefill: {
                                    title: sug,
                                    date: selectedIso,
                                    occasionId: occ.id,
                                    category: 'celebration',
                                  },
                                })
                              }
                              className="text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-brand-200 dark:border-brand-800 text-brand-700 dark:text-brand-300 hover:bg-brand-50 transition-colors"
                            >
                              + {sug}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}

              {/* Scheduled Activities on this day */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-bold text-slate-500 mb-2">
                  فعالیت‌های برنامه‌ریزی‌شده ({toPersianDigits(selectedActivities.length)})
                </div>
                {selectedActivities.length === 0 ? (
                  <p className="text-xs text-slate-400">فعالیتی در این تاریخ ثبت نشده است.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedActivities.map((act) => (
                      <div
                        key={act.id}
                        onClick={() => onNavigate({ moduleId: 'activities' })}
                        className="p-3 rounded-xl bg-brand-50/60 dark:bg-brand-950/30 border border-brand-200/60 dark:border-brand-800/60 cursor-pointer hover:border-brand-400"
                      >
                        <div className="font-bold text-xs text-slate-900 dark:text-white">
                          {act.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          مسئول: {act.responsible || 'معاونت پرورشی'} • وضعیت:{' '}
                          {act.status === 'done'
                            ? 'انجام شده'
                            : act.status === 'in_progress'
                              ? 'در حال اجرا'
                              : 'برنامه‌ریزی شده'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit Occasion Modal */}
      <Modal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        title={
          editingOccasion
            ? editingOccasion.source === 'bank'
              ? 'ویرایش شخصی مناسبت بانک'
              : 'ویرایش مناسبت اختصاصی مدرسه'
            : 'افزودن مناسبت اختصاصی مدرسه'
        }
        subtitle={
          editingOccasion?.source === 'bank'
            ? 'تغییرات شما به‌صورت مستقل ذخیره می‌شود و در به‌روزرسانی‌های آینده بانک از بین نمی‌رود.'
            : 'مناسبت‌هایی مانند سالروز تأسیس مدرسه، تاریخ امتحانات، جلسات انجمن یا جشن‌های محلی'
        }
      >
        <form onSubmit={saveOccasion} className="space-y-4">
          <div>
            <label className="label-text">عنوان مناسبت *</label>
            <input
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              className="input-field"
              placeholder="مثلاً: سالروز تأسیس آموزشگاه یا جلسه اولیا"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">ماه شمسی</label>
              <select
                value={formMonth}
                onChange={(e) => setFormMonth(Number(e.target.value))}
                className="input-field"
              >
                {JALALI_MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">روز ماه</label>
              <input
                type="number"
                min={1}
                max={31}
                value={formDay}
                onChange={(e) => setFormDay(Number(e.target.value))}
                className="input-field"
              />
            </div>
          </div>

          {(!editingOccasion || editingOccasion.source === 'custom') && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">دسته‌بندی</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as OccasionCategory)}
                  className="input-field"
                >
                  {Object.entries(CATEGORY_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRecurring}
                    onChange={(e) => setFormRecurring(e.target.checked)}
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  تکرار سالانه در همین تاریخ
                </label>
              </div>
            </div>
          )}

          <div>
            <label className="label-text">توضیحات</label>
            <textarea
              rows={2}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">یادداشت شخصی معاون پرورشی</label>
            <textarea
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              className="input-field"
              placeholder="نکات اجرایی سال‌های قبل یا هماهنگی‌های لازم..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCustomModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              ذخیره مناسبت
            </button>
          </div>
        </form>
      </Modal>

      {/* Independent Occasions Bank Management Modal */}
      <Modal
        open={bankModalOpen}
        onClose={() => setBankModalOpen(false)}
        title="مدیریت مستقل بانک مناسبت‌ها"
        subtitle="بانک مناسبت‌ها جدا از کدهای برنامه ذخیره شده و بدون از دست رفتن اطلاعات شما قابل به‌روزرسانی است."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
              <div className="text-lg font-black text-brand-700 dark:text-brand-400">
                {toPersianDigits(baseOccasions.length)}
              </div>
              <div className="text-[11px] text-slate-500">مناسبت بانک پایه</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
              <div className="text-lg font-black text-amber-600">
                {toPersianDigits(overrides.length)}
              </div>
              <div className="text-[11px] text-slate-500">ویرایش شخصی محفوظ</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
              <div className="text-lg font-black text-rose-600">
                {toPersianDigits(customOccasions.length)}
              </div>
              <div className="text-[11px] text-slate-500">مناسبت اختصاصی مدرسه</div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-brand-50/70 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-800 text-xs text-brand-900 dark:text-brand-200 leading-relaxed">
            نسخه فعلی بانک: <strong>{settings?.occasionsBankVersion || '1405.1.0'}</strong>
            <br />
            برای به‌روزرسانی سالانه مناسبت‌های قمری/ملی، کافی است فایل JSON جدید را بارگذاری کنید. تمام یادداشت‌ها، ویرایش‌ها، مناسبت‌های غیرفعال‌شده و مناسبت‌های اختصاصی مدرسه شما به‌طور کامل حفظ می‌شوند.
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportBankFile}
            className="hidden"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary text-xs"
            >
              <Upload className="w-4 h-4" />
              ورود فایل JSON جدید
            </button>
            <button onClick={handleExportBank} className="btn-secondary text-xs">
              <Download className="w-4 h-4" />
              دانلود فایل بانک فعلی
            </button>
            <button onClick={handleResyncDefaultBank} className="btn-secondary text-xs">
              <CalendarIcon className="w-4 h-4" />
              همگام‌سازی پیش‌فرض
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

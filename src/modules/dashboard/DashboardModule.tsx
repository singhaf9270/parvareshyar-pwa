import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  ClipboardCheck,
  Star,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Circle,
  Download,
  Plus,
  Sparkles,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { db } from '../../core/db/database';
import { loadDemoData } from '../../core/db/seedData';
import { mergeOccasions } from '../../core/storage/occasionsManager';
import { exportBackupToDownload } from '../../core/storage/backupEngine';
import {
  JALALI_MONTHS,
  formatCurrencyToman,
  formatJalaliISO,
  formatJalaliReadable,
  getJalaliDayDiff,
  getTodayJalali,
  getTodayJalaliString,
  toPersianDigits,
} from '../../core/jalali/jalali';
import { useToast } from '../../core/hooks/useToast';
import { StatCard } from '../../shared/components/StatCard';
import type { ModuleProps } from '../../core/types/module';

export const DashboardModule: React.FC<ModuleProps> = ({ onNavigate }) => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const activities = useLiveQuery(() => db.activities.toArray()) ?? [];
  const tournaments = useLiveQuery(() => db.tournaments.toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];
  const budget = useLiveQuery(() => db.budget.toArray()) ?? [];
  const baseOccasions = useLiveQuery(() => db.baseOccasions.toArray()) ?? [];
  const overrides = useLiveQuery(() => db.occasionOverrides.toArray()) ?? [];
  const customs = useLiveQuery(() => db.customOccasions.toArray()) ?? [];

  const today = getTodayJalali();
  const todayStr = getTodayJalaliString();

  const upcomingOccasions = useMemo(() => {
    const merged = mergeOccasions(baseOccasions, overrides, customs, today.jy).filter(
      (o) => !o.disabled
    );
    return merged
      .map((occ) => {
        let iso = formatJalaliISO({ jy: today.jy, jm: occ.month, jd: occ.day });
        let diff = getJalaliDayDiff(iso, todayStr);
        if (diff < 0) {
          iso = formatJalaliISO({ jy: today.jy + 1, jm: occ.month, jd: occ.day });
          diff = getJalaliDayDiff(iso, todayStr);
        }
        return { ...occ, nextIso: iso, daysLeft: diff };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 6);
  }, [baseOccasions, overrides, customs, today.jy, todayStr]);

  const activeActivities = useMemo(
    () =>
      activities
        .filter((a) => a.status === 'planned' || a.status === 'in_progress')
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 6),
    [activities]
  );

  const balance = useMemo(
    () => budget.reduce((acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount), 0),
    [budget]
  );

  const isEmptyWorkspace =
    students.length === 0 && activities.length === 0 && tournaments.length === 0;

  const toggleActivityDone = async (id: string, currentStatus: string) => {
    await db.activities.update(id, {
      status: currentStatus === 'done' ? 'planned' : 'done',
      updatedAt: new Date().toISOString(),
    });
    showToast('وضعیت فعالیت به‌روزرسانی شد');
  };

  const handleLoadDemo = async () => {
    await loadDemoData();
    showToast('داده‌های نمونه با موفقیت بارگذاری شدند. می‌توانید آزادانه ویرایش یا پاکسازی کنید.');
  };

  const handleQuickBackup = async () => {
    const res = await exportBackupToDownload();
    showToast(`پشتیبان کامل (${res.fileName}) با موفقیت ذخیره شد`);
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-brand-700 via-brand-800 to-slate-900 text-white p-6 sm:p-7 shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-medium mb-3">
              <Calendar className="w-3.5 h-3.5 text-amber-300" />
              <span>امروز {formatJalaliReadable(todayStr)}</span>
              <span>•</span>
              <span>سال تحصیلی {settings?.academicYear || '۱۴۰۵-۱۴۰۶'}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black">
              خوش آمدید، {settings?.deputyName || 'معاون پرورشی گرامی'}
            </h1>
            <p className="text-brand-100 text-sm mt-1">
              {settings?.schoolName || 'دفتر هوشمند معاونت پرورشی'} — تمامی داده‌ها به‌صورت امن و آفلاین در اختیار شماست.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onNavigate({ moduleId: 'activities', action: 'new' })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-all shadow-sm"
            >
              <Plus className="w-4 h-4" />
              ثبت فعالیت جدید
            </button>
            <button
              onClick={handleQuickBackup}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition-all"
            >
              <Download className="w-4 h-4" />
              پشتیبان فوری
            </button>
          </div>
        </div>
      </div>

      {/* First-run Optional Demo Loader */}
      {isEmptyWorkspace && (
        <div className="glass-card p-5 border-brand-200 dark:border-brand-800 bg-brand-50/50 dark:bg-brand-950/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-2xl bg-brand-100 dark:bg-brand-900/60 text-brand-700 dark:text-brand-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                دفتر پرورشی شما آماده شروع است!
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                می‌توانید مستقیم دانش‌آموزان و برنامه‌های واقعی مدرسه خود را ثبت کنید، یا برای آشنایی سریع با امکانات، داده‌های نمونه را بارگذاری نمایید (بعداً از تنظیمات قابل پاکسازی است).
              </p>
            </div>
          </div>
          <button onClick={handleLoadDemo} className="btn-primary shrink-0">
            بارگذاری داده‌های نمونه
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="فعالیت‌های در جریان"
          value={toPersianDigits(activeActivities.length)}
          subtitle={`کل برنامه‌ها: ${toPersianDigits(activities.length)} مورد`}
          icon={CheckSquare}
          tone="brand"
          onClick={() => onNavigate({ moduleId: 'activities' })}
        />
        <StatCard
          title="مسابقات و تورنمنت‌ها"
          value={toPersianDigits(tournaments.filter((t) => t.status !== 'completed').length)}
          subtitle={`مجموع رقابت‌ها: ${toPersianDigits(tournaments.length)} مورد`}
          icon={Trophy}
          tone="amber"
          onClick={() => onNavigate({ moduleId: 'tournaments' })}
        />
        <StatCard
          title="دانش‌آموزان ثبت‌شده"
          value={toPersianDigits(students.length)}
          subtitle="قابل استفاده در تمام ماژول‌ها"
          icon={Users}
          tone="sky"
          onClick={() => onNavigate({ moduleId: 'students' })}
        />
        <StatCard
          title="تراز بودجه پرورشی"
          value={formatCurrencyToman(balance)}
          subtitle={`${toPersianDigits(budget.length)} تراکنش مالی`}
          icon={Wallet}
          tone={balance >= 0 ? 'violet' : 'rose'}
          onClick={() => onNavigate({ moduleId: 'finance' })}
        />
      </div>

      {/* Main 2-Column Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upcoming Occasions */}
        <section className="lg:col-span-6 glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                مناسبت‌های پیش‌رو
              </h3>
              <p className="text-xs text-slate-500">از بانک مستقل مناسبت‌های تقویم شمسی</p>
            </div>
            <button
              onClick={() => onNavigate({ moduleId: 'calendar' })}
              className="text-xs font-bold text-brand-700 dark:text-brand-400 hover:underline"
            >
              مشاهده تقویم کامل
            </button>
          </div>

          <div className="space-y-2.5">
            {upcomingOccasions.map((occ) => (
              <div
                key={occ.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center shrink-0">
                    <span className="text-sm font-black text-brand-700 dark:text-brand-400 leading-none">
                      {toPersianDigits(occ.day)}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500 mt-1">
                      {JALALI_MONTHS[occ.month - 1]}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate">
                      {occ.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {occ.daysLeft === 0
                        ? 'امروز!'
                        : `${toPersianDigits(occ.daysLeft)} روز مانده`}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() =>
                    onNavigate({
                      moduleId: 'activities',
                      action: 'new',
                      prefill: {
                        title: `برنامه ویژه ${occ.title}`,
                        date: occ.nextIso,
                        occasionId: occ.id,
                        category: 'celebration',
                      },
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 dark:bg-brand-950/70 text-brand-700 dark:text-brand-300 text-xs font-bold shrink-0 transition-colors"
                >
                  برنامه‌ریزی
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Active Tasks & Quick Actions */}
        <section className="lg:col-span-6 space-y-6">
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  فعالیت‌ها و وظایف جاری
                </h3>
                <p className="text-xs text-slate-500">برنامه‌های زمان‌بندی‌شده نزدیک</p>
              </div>
              <button
                onClick={() => onNavigate({ moduleId: 'activities' })}
                className="text-xs font-bold text-brand-700 dark:text-brand-400 hover:underline"
              >
                همه فعالیت‌ها
              </button>
            </div>

            {activeActivities.length === 0 ? (
              <div className="text-center py-8 text-sm text-slate-400">
                فعالیت باز یا زمان‌بندی‌شده‌ای ثبت نشده است.
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeActivities.map((act) => {
                  const doneCount = act.subtasks.filter((s) => s.done).length;
                  return (
                    <div
                      key={act.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
                    >
                      <button
                        onClick={() => toggleActivityDone(act.id, act.status)}
                        className="text-slate-400 hover:text-brand-600 shrink-0"
                        title="تغییر وضعیت انجام"
                      >
                        {act.status === 'done' ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate">
                          {act.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                          <span>{formatJalaliReadable(act.date)}</span>
                          {act.subtasks.length > 0 && (
                            <span>
                              • مراحل: {toPersianDigits(doneCount)}/{toPersianDigits(act.subtasks.length)}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          act.priority === 'high'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                            : act.priority === 'medium'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {act.priority === 'high' ? 'فوری' : act.priority === 'medium' ? 'متوسط' : 'عادی'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Shortcuts */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onNavigate({ moduleId: 'engagement' })}
              className="glass-card p-4 text-right hover:border-amber-400 transition-all flex items-center gap-3"
            >
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600">
                <Star className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm">لیگ پرورشی کلاس‌ها</div>
                <div className="text-[11px] text-slate-500">امتیازدهی و صندوق کار خوب</div>
              </div>
            </button>
            <button
              onClick={() => onNavigate({ moduleId: 'strategic' })}
              className="glass-card p-4 text-right hover:border-brand-400 transition-all flex items-center gap-3"
            >
              <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm">اولویت‌ها و صبحگاه</div>
                <div className="text-[11px] text-slate-500">شاخص‌ها، شورا و ۱۶۹ فعالیت</div>
              </div>
            </button>
            <button
              onClick={() => onNavigate({ moduleId: 'tournaments', action: 'new' })}
              className="glass-card p-4 text-right hover:border-amber-400 transition-all flex items-center gap-3"
            >
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm">مسابقه جدید</div>
                <div className="text-[11px] text-slate-500">قرعه‌کشی و پوستر</div>
              </div>
            </button>
            <button
              onClick={() => onNavigate({ moduleId: 'awards', action: 'certificate' })}
              className="glass-card p-4 text-right hover:border-brand-400 transition-all flex items-center gap-3"
            >
              <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-700">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm">صدور لوح تقدیر</div>
                <div className="text-[11px] text-slate-500">خروجی PNG و چاپ</div>
              </div>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

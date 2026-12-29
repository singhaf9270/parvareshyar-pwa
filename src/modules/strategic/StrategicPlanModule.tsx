import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookMarked,
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Flag,
  Plus,
  Pencil,
  Printer,
  Search,
  Sunrise,
  Users,
} from 'lucide-react';
import { db } from '../../core/db/database';
import {
  ACTIVITIES_CATALOG,
  ANNUAL_ROADMAP_PHASES,
  EDUCATIONAL_DOMAINS,
  ORG_FLAGSHIP_EVENTS,
  PERIODIC_ACTIVITIES_CATALOG,
  STUDENT_ORGANIZATIONS,
} from '../../core/data/parvareshCatalog';
import {
  JALALI_MONTHS,
  generateId,
  getTodayJalaliString,
  toPersianDigits,
} from '../../core/jalali/jalali';
import { openPrintableReport } from '../../core/export/printExporter';
import { useToast } from '../../core/hooks/useToast';
import { Modal } from '../../shared/components/Modal';
import type { ActivityCategory, PriorityStatus, MinistryPriorityItem, CouncilPlanItem } from '../../core/types';
import type { ModuleProps } from '../../core/types/module';

const PRIO_STATUS_META: Record<PriorityStatus, { label: string; color: string }> = {
  not_started: { label: 'شروع نشده', color: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  in_progress: { label: 'در حال اجرا', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  completed: { label: 'تحقق یافته ✓', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
};

function mapSectionToCategory(section: string, subType: string): ActivityCategory {
  if (subType.includes('مسابقه')) return 'competition';
  if (subType.includes('اردو') || subType.includes('زیارتی')) return 'camp';
  if (section.includes('قرآنی') || section.includes('هیئت') || section.includes('اعتکاف')) return 'quran';
  if (section.includes('ورزش')) return 'sport';
  if (section.includes('مهارت')) return 'skills';
  if (section.includes('اجتماعی') || section.includes('تشکل')) return 'social';
  if (section.includes('مدیریتی')) return 'admin';
  if (section.includes('کتابخوانی')) return 'exhibition';
  return 'cultural';
}

export const StrategicPlanModule: React.FC<ModuleProps> = ({
  onNavigate,
  incomingPayload,
  clearIncomingPayload,
}) => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const priorities = useLiveQuery(() => db.ministryPriorities.toArray()) ?? [];
  const councilPlan = useLiveQuery(() => db.councilPlan.toArray()) ?? [];
  const morningDays = useLiveQuery(() => db.morningSchedule.orderBy('weekdayIndex').toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];

  const [tab, setTab] = useState<'priorities' | 'council' | 'morning' | 'catalog'>('priorities');
  const [prioAreaFilter, setPrioAreaFilter] = useState('all');

  // Catalog filters
  const [catSearch, setCatSearch] = useState('');
  const [catSectionFilter, setCatSectionFilter] = useState('all');
  const [catDomainFilter, setCatDomainFilter] = useState('all');
  const [catSubTab, setCatSubTab] = useState<'all' | 'periodic' | 'orgs'>('all');

  // Add custom council plan modal
  const [councilModalOpen, setCouncilModalOpen] = useState(false);
  const [newCouncilMonth, setNewCouncilMonth] = useState(7);
  const [newCouncilTitle, setNewCouncilTitle] = useState('');
  const [newCouncilDesc, setNewCouncilDesc] = useState('');
  const [editingCouncil, setEditingCouncil] = useState<CouncilPlanItem | null>(null);
  const [councilEditMonth, setCouncilEditMonth] = useState(7);
  const [councilEditTitle, setCouncilEditTitle] = useState('');
  const [councilEditDesc, setCouncilEditDesc] = useState('');
  const [editingPriority, setEditingPriority] = useState<MinistryPriorityItem | null>(null);
  const [priorityEditArea, setPriorityEditArea] = useState('');
  const [priorityEditTitle, setPriorityEditTitle] = useState('');
  const [priorityEditTarget, setPriorityEditTarget] = useState('');

  useEffect(() => {
    if (incomingPayload?.action === 'catalog') {
      setTab('catalog');
      clearIncomingPayload();
    } else if (incomingPayload?.action === 'morning') {
      setTab('morning');
      clearIncomingPayload();
    } else if (incomingPayload?.action === 'council') {
      setTab('council');
      clearIncomingPayload();
    }
  }, [incomingPayload, clearIncomingPayload]);

  const priorityAreas = useMemo(
    () => Array.from(new Set(priorities.map((p) => p.area))),
    [priorities]
  );

  const filteredPriorities = useMemo(
    () =>
      priorities.filter((p) => prioAreaFilter === 'all' || p.area === prioAreaFilter),
    [priorities, prioAreaFilter]
  );

  const prioStats = useMemo(() => {
    const done = priorities.filter((p) => p.status === 'completed').length;
    const active = priorities.filter((p) => p.status === 'in_progress').length;
    const pct = priorities.length > 0 ? Math.round((done / priorities.length) * 100) : 0;
    return { done, active, total: priorities.length, pct };
  }, [priorities]);

  const sortedCouncil = useMemo(() => {
    const academicOrder = [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6];
    return [...councilPlan].sort(
      (a, b) => academicOrder.indexOf(a.monthNumber) - academicOrder.indexOf(b.monthNumber)
    );
  }, [councilPlan]);

  const catalogSections = useMemo(
    () => Array.from(new Set(ACTIVITIES_CATALOG.map((c) => c.section))),
    []
  );

  const filteredCatalog = useMemo(() => {
    return ACTIVITIES_CATALOG.filter((item) => {
      if (catSectionFilter !== 'all' && item.section !== catSectionFilter) return false;
      if (catDomainFilter !== 'all' && item.primaryDomain !== catDomainFilter) return false;
      if (catSearch.trim()) {
        const q = catSearch.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.subType.toLowerCase().includes(q) ||
          item.section.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catSearch, catSectionFilter, catDomainFilter]);

  const openPriorityEditor = (item: MinistryPriorityItem) => { setEditingPriority(item); setPriorityEditArea(item.area); setPriorityEditTitle(item.title); setPriorityEditTarget(item.minimumTarget); };
  const savePriorityDetails = async (e: React.FormEvent) => {
    e.preventDefault(); if (!editingPriority || !priorityEditTitle.trim()) return;
    await db.ministryPriorities.update(editingPriority.id, { area: priorityEditArea.trim(), title: priorityEditTitle.trim(), minimumTarget: priorityEditTarget.trim(), updatedAt: new Date().toISOString() });
    setEditingPriority(null); showToast('مشخصات شاخص ویرایش شد.');
  };

  const updatePriorityStatus = async (id: string, status: PriorityStatus) => {
    await db.ministryPriorities.update(id, { status, updatedAt: new Date().toISOString() });
    showToast('وضعیت شاخص اولویت به‌روزرسانی شد');
  };

  const updatePriorityNote = async (id: string, notes: string) => {
    await db.ministryPriorities.update(id, { notes, updatedAt: new Date().toISOString() });
  };

  const toggleCouncilDone = async (id: string, done: boolean) => {
    await db.councilPlan.update(id, { done: !done });
    showToast(!done ? 'اقدام شورا تیک خورد' : 'وضعیت اقدام شورا تغییر کرد');
  };

  const openCouncilEditor = (item: CouncilPlanItem) => { setEditingCouncil(item); setCouncilEditMonth(item.monthNumber); setCouncilEditTitle(item.title); setCouncilEditDesc(item.description); setCouncilModalOpen(true); };
  const saveCouncilItem = async (e: React.FormEvent) => {
    e.preventDefault(); if (!editingCouncil || !councilEditTitle.trim()) return;
    await db.councilPlan.update(editingCouncil.id, { monthNumber: councilEditMonth, monthName: JALALI_MONTHS[councilEditMonth - 1], title: councilEditTitle.trim(), description: councilEditDesc.trim() });
    setEditingCouncil(null); setCouncilModalOpen(false); showToast('مصوبه شورا ویرایش شد.');
  };

  const handleAddCouncilItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouncilTitle.trim()) return;
    await db.councilPlan.put({
      id: generateId('cnc'),
      monthName: JALALI_MONTHS[newCouncilMonth - 1],
      monthNumber: newCouncilMonth,
      title: newCouncilTitle.trim(),
      description: newCouncilDesc.trim(),
      primaryDomain: 'اجتماعی و سیاسی',
      done: false,
      notes: '',
    });
    setNewCouncilTitle('');
    setNewCouncilDesc('');
    setCouncilModalOpen(false);
    showToast('مصوبه / اقدام جدید به برنامه سالانه شورا اضافه شد');
  };

  const updateMorningDay = async (
    id: string,
    patch: Partial<{ theme: string; suggestedContent: string; hostStudentName: string; notes: string }>
  ) => {
    await db.morningSchedule.update(id, patch);
  };

  const printPrioritiesReport = () => {
    const rows = priorities
      .map(
        (p, i) => `
      <tr>
        <td>${toPersianDigits(i + 1)}</td>
        <td>${p.area}</td>
        <td><strong>${p.title}</strong></td>
        <td>${p.minimumTarget}</td>
        <td>${PRIO_STATUS_META[p.status].label}</td>
        <td>${p.notes || '-'}</td>
      </tr>`
      )
      .join('');
    openPrintableReport({
      title: 'گزارش ارزیابی اولویت‌ها و شاخص‌های فعالیت‌های پرورشی',
      schoolName: settings?.schoolName || 'دبستان رازی',
      subtitle: `درصد تحقق کل شاخص‌ها: ${toPersianDigits(prioStats.pct)}٪ (${toPersianDigits(prioStats.done)} از ${toPersianDigits(prioStats.total)})`,
      landscape: true,
      bodyHtml: `<table><thead><tr><th>ردیف</th><th>حوزه فعالیت</th><th>برنامه / فعالیت</th><th>کمینه میزان مورد انتظار</th><th>وضعیت</th><th>توضیحات / مستند</th></tr></thead><tbody>${rows}</tbody></table>`,
    });
  };

  const printMorningPoster = () => {
    const rows = morningDays
      .map(
        (d) => `
      <tr>
        <td><strong>${d.dayName}</strong></td>
        <td>${d.theme}</td>
        <td>${d.suggestedContent}</td>
        <td>${d.hostStudentName || 'تعیین هفتگی'}</td>
      </tr>`
      )
      .join('');
    openPrintableReport({
      title: 'برنامه هفتگی مراسم آغازین (صبحگاه مشارکتی)',
      schoolName: settings?.schoolName || 'دبستان رازی',
      subtitle: `سال تحصیلی ${settings?.academicYear || '۱۴۰۵-۱۴۰۶'}`,
      bodyHtml: `<table><thead><tr><th>روز هفته</th><th>محور اصلی</th><th>محتوای پیشنهادی</th><th>مجری / مسئول دانش‌آموزی</th></tr></thead><tbody>${rows}</tbody></table>`,
    });
  };

  return (
    <div className="space-y-5">
      {/* Navigation Tabs */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTab('priorities')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'priorities'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            اولویت‌ها و نقشه راه ({toPersianDigits(prioStats.pct)}٪)
          </button>
          <button
            onClick={() => setTab('council')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'council'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Users className="w-4 h-4" />
            شورای دانش‌آموزی ({toPersianDigits(councilPlan.filter((c) => c.done).length)}/{toPersianDigits(councilPlan.length)})
          </button>
          <button
            onClick={() => setTab('morning')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'morning'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sunrise className="w-4 h-4" />
            برنامه هفتگی صبحگاه
          </button>
          <button
            onClick={() => setTab('catalog')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'catalog'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <BookMarked className="w-4 h-4" />
            بانک ۱۶۹ فعالیت و تشکل‌ها
          </button>
        </div>
      </div>

      {/* TAB 1: MINISTRY PRIORITIES & MONTHLY ROADMAP */}
      {tab === 'priorities' && (
        <div className="space-y-6">
          {/* Progress Overview */}
          <div className="glass-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-black text-base">شاخص‌ها و اولویت‌های ۲۶گانه فعالیت‌های پرورشی</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  رصد کمینه میزان مورد انتظار در ۵ حوزه اصلی (امور تربیتی، قرآن و نماز، فرهنگی و اردوها، سازمان دانش‌آموزی، مشاوره و نماد)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={prioAreaFilter}
                  onChange={(e) => setPrioAreaFilter(e.target.value)}
                  className="input-field !w-auto text-xs"
                >
                  <option value="all">همه ۵ حوزه</option>
                  {priorityAreas.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <button onClick={printPrioritiesReport} className="btn-secondary text-xs">
                  <Printer className="w-4 h-4" />
                  چاپ ارزیابی
                </button>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span>
                  تحقق یافته: {toPersianDigits(prioStats.done)} مورد • در حال اجرا: {toPersianDigits(prioStats.active)} مورد از کل {toPersianDigits(prioStats.total)} شاخص
                </span>
                <span className="text-brand-700 dark:text-brand-400">{toPersianDigits(prioStats.pct)}٪</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-brand-600 to-emerald-500 rounded-full transition-all"
                  style={{ width: `${prioStats.pct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Checklist Table */}
          <div className="glass-card overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="py-3 px-4 text-right">حوزه</th>
                  <th className="py-3 px-4 text-right">برنامه / شاخص اولویت‌دار</th>
                  <th className="py-3 px-4 text-right">کمینه میزان مورد انتظار</th>
                  <th className="py-3 px-4 text-right">وضعیت تحقق</th>
                  <th className="py-3 px-4 text-right">یادداشت / مستند</th>
                </tr>
              </thead>
              <tbody>
                {filteredPriorities.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <td className="py-3 px-4 font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      <button onClick={() => openPriorityEditor(item)} className="text-right hover:text-brand-700" title="ویرایش شاخص">{item.area}</button>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white max-w-md">
                      <button onClick={() => openPriorityEditor(item)} className="text-right hover:text-brand-700" title="ویرایش شاخص">{item.title}</button>
                    </td>
                    <td className="py-3 px-4 text-brand-700 dark:text-brand-400 font-semibold whitespace-nowrap">
                      <button onClick={() => openPriorityEditor(item)} className="text-right hover:text-brand-700" title="ویرایش شاخص">{item.minimumTarget}</button>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={item.status}
                        onChange={(e) => updatePriorityStatus(item.id, e.target.value as PriorityStatus)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border-0 cursor-pointer ${PRIO_STATUS_META[item.status].color}`}
                      >
                        <option value="not_started">شروع نشده</option>
                        <option value="in_progress">در حال اجرا</option>
                        <option value="completed">تحقق یافته ✓</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <input
                        defaultValue={item.notes}
                        onBlur={(e) => updatePriorityNote(item.id, e.target.value)}
                        placeholder="ثبت توضیح یا آمار..."
                        className="input-field !py-1.5 !px-2.5 text-xs min-w-[160px]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Monthly Roadmap (شهریور تا خرداد) */}
          <div className="space-y-3">
            <h3 className="font-black text-base flex items-center gap-2">
              <Flag className="w-5 h-5 text-brand-600" />
              نقشه راه ماهانه سال تحصیلی (شهریور تا خرداد)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {ANNUAL_ROADMAP_PHASES.map((rm) => (
                <div key={rm.phase} className="glass-card p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="font-black text-sm text-brand-700 dark:text-brand-400">
                      {rm.phase}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                      {rm.focus}
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {rm.items.map((it) => (
                      <li key={it} className="flex items-start gap-1.5">
                        <span className="text-brand-600 font-bold">•</span>
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STUDENT COUNCIL ANNUAL PLAN */}
      {tab === 'council' && (
        <div className="space-y-4">
          <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-black text-base">برنامه سالانه شورای دانش‌آموزی (مهر تا خرداد)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                پیگیری جلسات، انتخابات، نظرسنجی و اجرای طرح‌های پیشنهادی دانش‌آموزان (ساحت اجتماعی و سیاسی)
              </p>
            </div>
            <button onClick={() => setCouncilModalOpen(true)} className="btn-primary text-xs">
              <Plus className="w-4 h-4" />
              افزودن جلسه / مصوبه
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {sortedCouncil.map((item) => (
              <div
                key={item.id}
                className={`glass-card p-4 flex flex-col justify-between gap-3 transition-all ${
                  item.done ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-200 dark:border-emerald-900' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => toggleCouncilDone(item.id, item.done)}
                    className="mt-0.5 shrink-0"
                  >
                    {item.done ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 hover:text-brand-600" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-brand-100 dark:bg-brand-950/70 text-brand-800 dark:text-brand-300 text-[11px] font-bold">
                        {item.monthName}
                      </span>
                      <span className="text-[10px] text-slate-400">{item.primaryDomain}</span>
                      <button onClick={() => openCouncilEditor(item)} className="text-brand-700 p-1" title="ویرایش مصوبه"><Pencil className="w-3.5 h-3.5" /></button>
                    </div>
                    <h4 className={`font-bold text-sm ${item.done ? 'line-through text-slate-400' : ''}`}>
                      {item.title}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">{item.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    defaultValue={item.notes}
                    onBlur={(e) => db.councilPlan.update(item.id, { notes: e.target.value })}
                    placeholder="ثبت صورت‌جلسه یا نتیجه اجرا..."
                    className="input-field !py-1.5 text-xs flex-1"
                  />
                  <button
                    onClick={() =>
                      onNavigate({
                        moduleId: 'activities',
                        action: 'new',
                        prefill: {
                          title: item.title,
                          category: 'meeting',
                          primaryDomain: item.primaryDomain,
                          organization: 'شورای دانش‌آموزی',
                          description: item.description,
                        },
                      })
                    }
                    className="btn-secondary !py-1.5 !px-3 text-xs shrink-0"
                    title="افزودن به تقویم و فعالیت‌ها"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    زمان‌بندی
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: WEEKLY MORNING CEREMONY SCHEDULE */}
      {tab === 'morning' && (
        <div className="space-y-4">
          <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-black text-base">برنامه هفتگی مراسم آغازین (صبحگاه مشارکتی)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                شنبه تا چهارشنبه — هر روز با محور مشخص، مجری دانش‌آموزی و قابلیت چاپ برای نصب در دفتر و تابلو
              </p>
            </div>
            <button onClick={printMorningPoster} className="btn-primary text-xs">
              <Printer className="w-4 h-4" />
              چاپ جدول برنامه صبحگاه
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {morningDays.map((day) => (
              <div key={day.id} className="glass-card p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <span className="font-black text-base text-brand-700 dark:text-brand-400">
                    {day.dayName}
                  </span>
                  <input aria-label={`محور ${day.dayName}`} defaultValue={day.theme} onBlur={(e) => updateMorningDay(day.id, { theme: e.target.value })} className="input-field !w-36 !py-1 text-xs font-bold" />
                </div>

                <div>
                  <label className="label-text">محتوای پیشنهادی</label>
                  <textarea
                    rows={2}
                    defaultValue={day.suggestedContent}
                    onBlur={(e) => updateMorningDay(day.id, { suggestedContent: e.target.value })}
                    className="input-field text-xs"
                  />
                </div>

                <div>
                  <label className="label-text">مجری / دانش‌آموز مسئول این هفته</label>
                  <input
                    list={`morning-students-${day.id}`}
                    defaultValue={day.hostStudentName}
                    onBlur={(e) => updateMorningDay(day.id, { hostStudentName: e.target.value })}
                    className="input-field text-xs"
                    placeholder="انتخاب یا تایپ نام دانش‌آموز..."
                  />
                  <datalist id={`morning-students-${day.id}`}>
                    {students.map((st) => (
                      <option key={st.id} value={st.fullName} />
                    ))}
                  </datalist>
                </div>

                <button
                  onClick={() =>
                    onNavigate({
                      moduleId: 'activities',
                      action: 'new',
                      prefill: {
                        title: `مراسم صبحگاه ${day.dayName} (${day.theme})`,
                        date: getTodayJalaliString(),
                        category: 'morning',
                        primaryDomain: 'اعتقادی، عبادی و اخلاقی',
                        recurrence: 'weekly',
                        description: `${day.suggestedContent}${day.hostStudentName ? ` — مجری: ${day.hostStudentName}` : ''}`,
                      },
                    })
                  }
                  className="btn-secondary w-full text-xs"
                >
                  ثبت اجرای این برنامه در فعالیت‌ها
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: COMPREHENSIVE 169-ACTIVITY CATALOG + PERIODIC + ORGANIZATIONS */}
      {tab === 'catalog' && (
        <div className="space-y-4">
          <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCatSubTab('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  catSubTab === 'all' ? 'bg-brand-700 text-white' : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                کاتالوگ فعالیت‌ها ({toPersianDigits(ACTIVITIES_CATALOG.length)})
              </button>
              <button
                onClick={() => setCatSubTab('periodic')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  catSubTab === 'periodic' ? 'bg-brand-700 text-white' : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                فعالیت‌های دوره‌ای ({toPersianDigits(PERIODIC_ACTIVITIES_CATALOG.length)})
              </button>
              <button
                onClick={() => setCatSubTab('orgs')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  catSubTab === 'orgs' ? 'bg-brand-700 text-white' : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                ۸ تشکل و ۲۱ برنامه شاخص
              </button>
            </div>
          </div>

          {catSubTab === 'all' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={catSearch}
                    onChange={(e) => setCatSearch(e.target.value)}
                    placeholder="جست‌وجو در ۱۶۹ فعالیت (اردو، کتابخانه، اعتکاف، مهارت زندگی، پویش...)"
                    className="input-field !pr-9"
                  />
                </div>
                <select
                  value={catSectionFilter}
                  onChange={(e) => setCatSectionFilter(e.target.value)}
                  className="input-field !w-auto text-xs"
                >
                  <option value="all">همه حوزه‌ها ({toPersianDigits(catalogSections.length)})</option>
                  {catalogSections.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={catDomainFilter}
                  onChange={(e) => setCatDomainFilter(e.target.value)}
                  className="input-field !w-auto text-xs"
                >
                  <option value="all">همه ساحت‌ها</option>
                  {EDUCATIONAL_DOMAINS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredCatalog.map((item) => (
                  <div
                    key={item.id}
                    className="glass-card p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="text-[10px] font-bold text-slate-400 mb-1">
                        {item.section}
                      </div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                        {item.title}
                      </h4>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                          {item.subType}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                          {item.primaryDomain}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        onNavigate({
                          moduleId: 'activities',
                          action: 'new',
                          prefill: {
                            title: item.title,
                            category: mapSectionToCategory(item.section, item.subType),
                            primaryDomain: item.primaryDomain,
                          },
                        })
                      }
                      className="btn-secondary !py-1.5 text-xs w-full"
                    >
                      + افزودن به برنامه مدرسه
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {catSubTab === 'periodic' && (
            <div className="glass-card overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-3 px-4 text-right">دوره تکرار</th>
                    <th className="py-3 px-4 text-right">فعالیت دوره‌ای</th>
                    <th className="py-3 px-4 text-right">ساحت اصلی</th>
                    <th className="py-3 px-4 text-left">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {PERIODIC_ACTIVITIES_CATALOG.map((per) => (
                    <tr key={per.id} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-3 px-4 font-bold text-brand-700 dark:text-brand-400">
                        {per.period}
                      </td>
                      <td className="py-3 px-4 font-bold">{per.title}</td>
                      <td className="py-3 px-4">{per.primaryDomain}</td>
                      <td className="py-3 px-4 text-left">
                        <button
                          onClick={() =>
                            onNavigate({
                              moduleId: 'activities',
                              action: 'new',
                              prefill: {
                                title: per.title,
                                primaryDomain: per.primaryDomain,
                                recurrence:
                                  per.period === 'روزانه'
                                    ? 'daily'
                                    : per.period === 'هفتگی'
                                      ? 'weekly'
                                      : per.period === 'ماهانه'
                                        ? 'monthly'
                                        : per.period === 'فصلی'
                                          ? 'seasonal'
                                          : 'yearly',
                              },
                            })
                          }
                          className="btn-secondary !py-1 !px-2.5 text-[11px]"
                        >
                          ثبت در فعالیت‌ها
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {catSubTab === 'orgs' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {STUDENT_ORGANIZATIONS.map((org) => (
                  <div key={org.id} className="glass-card p-4 space-y-2 flex flex-col justify-between">
                    <div>
                      <h4 className="font-black text-sm text-brand-700 dark:text-brand-400">
                        {org.name}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        {org.activitiesText}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        onNavigate({
                          moduleId: 'activities',
                          action: 'new',
                          prefill: {
                            title: `برنامه ${org.name}`,
                            category: 'meeting',
                            organization: org.name,
                            primaryDomain: 'اجتماعی و سیاسی',
                          },
                        })
                      }
                      className="btn-secondary !py-1.5 text-xs w-full"
                    >
                      ثبت فعالیت برای این تشکل
                    </button>
                  </div>
                ))}
              </div>

              <div className="glass-card p-5">
                <h4 className="font-bold text-sm mb-3">
                  ۲۱ برنامه مناسبتی و شاخص تشکل‌ها (کلیک برای برنامه‌ریزی فوری)
                </h4>
                <div className="flex flex-wrap gap-2">
                  {ORG_FLAGSHIP_EVENTS.map((ev) => (
                    <button
                      key={ev.id}
                      onClick={() =>
                        onNavigate({
                          moduleId: 'activities',
                          action: 'new',
                          prefill: {
                            title: ev.title,
                            category: ev.title.includes('اردو') ? 'camp' : 'celebration',
                            description: `دسته: ${ev.categoryLabel}`,
                          },
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-950/60 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-all"
                    >
                      <span>{ev.title}</span>
                      <span className="mr-1.5 text-[10px] text-slate-400">({ev.categoryLabel})</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal open={Boolean(editingPriority)} onClose={() => setEditingPriority(null)} title="ویرایش شاخص اولویت‌دار">
        <form onSubmit={savePriorityDetails} className="space-y-4">
          <div><label className="label-text">حوزه</label><input className="input-field" value={priorityEditArea} onChange={(e) => setPriorityEditArea(e.target.value)} /></div>
          <div><label className="label-text">عنوان برنامه / شاخص</label><input required className="input-field" value={priorityEditTitle} onChange={(e) => setPriorityEditTitle(e.target.value)} /></div>
          <div><label className="label-text">کمینه میزان مورد انتظار</label><textarea rows={2} className="input-field" value={priorityEditTarget} onChange={(e) => setPriorityEditTarget(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingPriority(null)} className="btn-secondary">انصراف</button><button type="submit" className="btn-primary">ذخیره تغییرات</button></div>
        </form>
      </Modal>

      {/* Add Custom Council Plan Modal */}
      <Modal
        open={councilModalOpen}
        onClose={() => { setCouncilModalOpen(false); setEditingCouncil(null); }}
        title={editingCouncil ? 'ویرایش جلسه / مصوبه شورا' : 'افزودن جلسه یا طرح جدید شورای دانش‌آموزی'}
      >
        <form onSubmit={editingCouncil ? saveCouncilItem : handleAddCouncilItem} className="space-y-4">
          <div>
            <label className="label-text">ماه اجرا</label>
            <select
              value={editingCouncil ? councilEditMonth : newCouncilMonth}
              onChange={(e) => editingCouncil ? setCouncilEditMonth(Number(e.target.value)) : setNewCouncilMonth(Number(e.target.value))}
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
            <label className="label-text">عنوان اقدام یا مصوبه شورا *</label>
            <input
              required
              value={editingCouncil ? councilEditTitle : newCouncilTitle}
              onChange={(e) => editingCouncil ? setCouncilEditTitle(e.target.value) : setNewCouncilTitle(e.target.value)}
              className="input-field"
              placeholder="مثلاً: اجرای پویش حیاط پاک به پیشنهاد کمیته بهداشت شورا"
            />
          </div>
          <div>
            <label className="label-text">توضیحات</label>
            <textarea
              rows={2}
              value={editingCouncil ? councilEditDesc : newCouncilDesc}
              onChange={(e) => editingCouncil ? setCouncilEditDesc(e.target.value) : setNewCouncilDesc(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCouncilModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              {editingCouncil ? 'ذخیره تغییرات' : 'ثبت در برنامه شورا'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

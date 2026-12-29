import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookMarked,
  History,
  Sparkles,
  CheckCircle2,
  Circle,
  Edit3,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import { db } from '../../core/db/database';
import {
  ACTIVITIES_CATALOG,
  EDUCATIONAL_DOMAINS,
  STUDENT_ORGANIZATIONS,
} from '../../core/data/parvareshCatalog';
import {
  formatJalaliReadable,
  generateId,
  getTodayJalaliString,
  getTodayJalali,
  getJalaliDayDiff,
  toPersianDigits,
} from '../../core/jalali/jalali';
import { openPrintableReport } from '../../core/export/printExporter';
import { useToast } from '../../core/hooks/useToast';
import { Modal } from '../../shared/components/Modal';
import { JalaliDatePicker } from '../../shared/components/JalaliDatePicker';
import type {
  Activity,
  ActivityCategory,
  ActivityPriority,
  ActivityRecurrence,
  ActivityStatus,
  ActivitySubtask,
} from '../../core/types';
import type { ModuleProps } from '../../core/types/module';

export const ACTIVITY_CATEGORIES: Record<ActivityCategory, string> = {
  morning: 'مراسم صبحگاه',
  celebration: 'جشن و مناسبت',
  camp: 'اردو و زیارت',
  prayer: 'نماز جماعت',
  quran: 'قرآنی و مذهبی',
  exhibition: 'کتابخوانی و نمایشگاه',
  meeting: 'شورا و تشکل‌ها',
  competition: 'مسابقه و جشنواره',
  cultural: 'فرهنگی و هنری',
  sport: 'ورزش و سلامت',
  social: 'اجتماعی و جهادی',
  skills: 'مهارت‌های زندگی',
  admin: 'مدیریتی و مستندسازی',
};

const RECURRENCE_LABELS: Record<ActivityRecurrence, string> = {
  once: 'یک‌باره',
  daily: 'روزانه',
  weekly: 'هفتگی',
  monthly: 'ماهانه',
  seasonal: 'فصلی',
  yearly: 'سالانه',
};

const STATUS_LABELS: Record<ActivityStatus, { label: string; color: string }> = {
  planned: { label: 'برنامه‌ریزی شده', color: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' },
  in_progress: { label: 'در حال اجرا', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  done: { label: 'انجام شده', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  cancelled: { label: 'لغو شده', color: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
};

export const ActivitiesModule: React.FC<ModuleProps> = ({
  onNavigate,
  incomingPayload,
  clearIncomingPayload,
}) => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const activities = useLiveQuery(() => db.activities.orderBy('date').reverse().toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];
  const occasions = useLiveQuery(async () => {
    const [base, custom, overrides] = await Promise.all([db.baseOccasions.toArray(), db.customOccasions.toArray(), db.occasionOverrides.toArray()]);
    const overrideMap = new Map(overrides.map((item) => [item.id, item]));
    return [...base, ...custom].map((item) => {
      const override = overrideMap.get(item.id);
      if (override?.disabled) return null;
      return { ...item, title: override?.customTitle || item.title, month: override?.customMonth || item.month, day: override?.customDay || item.day, description: override?.customDescription || item.description };
    }).filter((item): item is NonNullable<typeof item> => Boolean(item));
  }) ?? [];
  const tournaments = useLiveQuery(() => db.tournaments.toArray()) ?? [];
  const camps = useLiveQuery(() => db.camps.toArray()) ?? [];

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterDomain, setFilterDomain] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('celebration');
  const [primaryDomain, setPrimaryDomain] = useState<string>(EDUCATIONAL_DOMAINS[0]);
  const [organization, setOrganization] = useState<string>('');
  const [recurrence, setRecurrence] = useState<ActivityRecurrence>('once');
  const [date, setDate] = useState(getTodayJalaliString());
  const [time, setTime] = useState('08:00');
  const [status, setStatus] = useState<ActivityStatus>('planned');
  const [priority, setPriority] = useState<ActivityPriority>('medium');
  const [responsible, setResponsible] = useState('');
  const [occasionId, setOccasionId] = useState<string | undefined>(undefined);
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [subtasksText, setSubtasksText] = useState('');
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');

  useEffect(() => {
    if (incomingPayload?.action === 'new') {
      const pre = incomingPayload.prefill ?? {};
      setEditing(null);
      setTitle(typeof pre.title === 'string' ? pre.title : '');
      setCategory((pre.category as ActivityCategory) || 'celebration');
      setPrimaryDomain(
        typeof pre.primaryDomain === 'string' && pre.primaryDomain
          ? pre.primaryDomain
          : EDUCATIONAL_DOMAINS[1]
      );
      setOrganization(typeof pre.organization === 'string' ? pre.organization : '');
      setRecurrence((pre.recurrence as ActivityRecurrence) || 'once');
      setDate(typeof pre.date === 'string' ? pre.date : getTodayJalaliString());
      setTime('08:00');
      setStatus('planned');
      setPriority('medium');
      setResponsible('');
      setOccasionId(typeof pre.occasionId === 'string' ? pre.occasionId : undefined);
      setDescription(typeof pre.description === 'string' ? pre.description : '');
      setNotes('');
      setSubtasksText(Array.isArray(pre.steps) ? (pre.steps as string[]).join('\n') : '');
      setParticipantIds([]);
      setCatalogSearch('');
      setModalOpen(true);
      clearIncomingPayload();
    }
  }, [incomingPayload, clearIncomingPayload]);

  const filtered = useMemo(() => {
    return activities.filter((a) => {
      if (filterStatus !== 'all' && a.status !== filterStatus) return false;
      if (filterCategory !== 'all' && a.category !== filterCategory) return false;
      if (filterDomain !== 'all' && a.primaryDomain !== filterDomain) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          (a.responsible || '').toLowerCase().includes(q) ||
          (a.organization || '').toLowerCase().includes(q) ||
          (a.description || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activities, filterStatus, filterCategory, filterDomain, search]);

  const upcomingOccasions = useMemo(() => {
    const today = getTodayJalali();
    const todayIso = getTodayJalaliString();
    return occasions.map((occasion) => {
      const years = occasion.year ? [occasion.year] : [today.jy, today.jy + 1];
      const upcoming = years.map((year) => {
        const dateIso = `${year}/${String(occasion.month).padStart(2, '0')}/${String(occasion.day).padStart(2, '0')}`;
        return { dateIso, daysAway: getJalaliDayDiff(dateIso, todayIso) };
      }).filter((item) => item.daysAway >= 0 && item.daysAway <= 45).sort((a, b) => a.daysAway - b.daysAway)[0];
      return upcoming ? { ...occasion, ...upcoming } : null;
    }).filter((item): item is NonNullable<typeof item> => Boolean(item)).sort((a, b) => a.daysAway - b.daysAway).slice(0, 8);
  }, [occasions]);

  const completedHistory = useMemo(() => {
    const completedActivities = activities.filter((item) => item.status === 'done').map((item) => ({ id: item.id, title: item.title, date: item.date, kind: ACTIVITY_CATEGORIES[item.category] }));
    const completedTournaments = tournaments.filter((item) => item.status === 'completed').map((item) => ({ id: item.id, title: item.title, date: item.endDate || item.startDate, kind: 'مسابقه' }));
    const completedCamps = camps.filter((item) => item.status === 'completed').map((item) => ({ id: item.id, title: item.title, date: item.date, kind: 'اردو' }));
    return [...completedActivities, ...completedTournaments, ...completedCamps].sort((a, b) => b.date.localeCompare(a.date));
  }, [activities, tournaments, camps]);

  const normalizeActivityTitle = (value: string) =>
    value.toLowerCase().replace(/[\u0640\u200c\sـ،؛:()\-]/g, '').replace(/برگزاری|اجرای|انجام/g, '');

  const isAlreadyDone = (titleText: string) => {
    const normalized = normalizeActivityTitle(titleText);
    return completedHistory.some((item) => {
      const previous = normalizeActivityTitle(item.title);
      return previous === normalized || (normalized.length > 5 && previous.includes(normalized)) || (previous.length > 5 && normalized.includes(previous));
    });
  };

  const occasionRecommendations = useMemo(() => {
    const recommendations = upcomingOccasions.flatMap((occasion) => {
      const domain = occasion.primaryDomain || EDUCATIONAL_DOMAINS[0];
      const occasionTitles = occasion.suggestedActivities?.filter(Boolean) ?? [];
      // The current occasions bank often has empty suggestedActivities arrays.
      // In that case, derive practical suggestions from the activity catalog
      // using the occasion's educational domain instead of hiding the feature.
      const titles = occasionTitles.length > 0
        ? occasionTitles
        : ACTIVITIES_CATALOG.filter((item) => item.primaryDomain === domain).slice(0, 2).map((item) => item.title);
      return titles.map((suggestedTitle) => ({
        title: suggestedTitle, occasionId: occasion.id, occasionTitle: occasion.title,
        date: occasion.dateIso, daysAway: occasion.daysAway, primaryDomain: domain,
      }));
    });
    const unique = recommendations.filter((item, index, all) =>
      all.findIndex((other) => normalizeActivityTitle(other.title) === normalizeActivityTitle(item.title)) === index
    );
    // Keep the panel useful even when the calendar has no upcoming occasion
    // in the 45-day window.
    if (unique.length > 0) return unique.slice(0, 8);
    return ACTIVITIES_CATALOG.slice(0, 8).map((item) => ({
      title: item.title, occasionId: '', occasionTitle: 'پیشنهاد از بانک فعالیت‌ها',
      date: getTodayJalaliString(), daysAway: 0, primaryDomain: item.primaryDomain,
    }));
  }, [upcomingOccasions]);

  const catalogSuggestions = useMemo(() => {
    if (!catalogSearch.trim()) return [];
    const q = catalogSearch.trim().toLowerCase();
    return ACTIVITIES_CATALOG.filter(
      (c) => c.title.toLowerCase().includes(q) || c.section.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [catalogSearch]);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setCategory('celebration');
    setPrimaryDomain(EDUCATIONAL_DOMAINS[0]);
    setOrganization('');
    setRecurrence('once');
    setDate(getTodayJalaliString());
    setTime('08:00');
    setStatus('planned');
    setPriority('medium');
    setResponsible('');
    setOccasionId(undefined);
    setDescription('');
    setNotes('');
    setSubtasksText('');
    setParticipantIds([]);
    setCatalogSearch('');
    setModalOpen(true);
  };

  const openEdit = (act: Activity) => {
    setEditing(act);
    setTitle(act.title);
    setCategory(act.category);
    setPrimaryDomain(act.primaryDomain || EDUCATIONAL_DOMAINS[0]);
    setOrganization(act.organization || '');
    setRecurrence(act.recurrence || 'once');
    setDate(act.date);
    setTime(act.time || '08:00');
    setStatus(act.status);
    setPriority(act.priority);
    setResponsible(act.responsible || '');
    setOccasionId(act.occasionId);
    setDescription(act.description || '');
    setNotes(act.notes || '');
    setSubtasksText(act.subtasks.map((s) => s.title).join('\n'));
    setParticipantIds(act.participantStudentIds || []);
    setCatalogSearch('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();

    const parsedSteps: ActivitySubtask[] = subtasksText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const prev = editing?.subtasks.find((s) => s.title === line);
        return prev ?? { id: generateId('st'), title: line, done: false };
      });

    if (editing) {
      await db.activities.update(editing.id, {
        title: title.trim(),
        category,
        primaryDomain,
        organization: organization || undefined,
        recurrence,
        date,
        time,
        status,
        priority,
        responsible: responsible.trim(),
        occasionId,
        description: description.trim(),
        notes: notes.trim(),
        subtasks: parsedSteps,
        participantStudentIds: participantIds,
        updatedAt: now,
      });
      showToast('فعالیت ویرایش شد');
    } else {
      await db.activities.put({
        id: generateId('act'),
        title: title.trim(),
        category,
        primaryDomain,
        organization: organization || undefined,
        recurrence,
        date,
        time,
        status,
        priority,
        responsible: responsible.trim(),
        occasionId,
        description: description.trim(),
        notes: notes.trim(),
        subtasks: parsedSteps,
        participantStudentIds: participantIds,
        createdAt: now,
        updatedAt: now,
      });
      showToast('فعالیت پرورشی جدید ثبت شد');
    }
    setModalOpen(false);
  };

  const toggleSubtask = async (act: Activity, stId: string) => {
    const nextSubs = act.subtasks.map((s) => (s.id === stId ? { ...s, done: !s.done } : s));
    const allDone = nextSubs.length > 0 && nextSubs.every((s) => s.done);
    await db.activities.update(act.id, {
      subtasks: nextSubs,
      status: allDone ? 'done' : act.status,
      updatedAt: new Date().toISOString(),
    });
  };

  const changeStatus = async (id: string, nextStatus: ActivityStatus) => {
    await db.activities.update(id, { status: nextStatus, updatedAt: new Date().toISOString() });
    showToast('وضعیت فعالیت تغییر کرد');
  };

  const removeActivity = async (id: string) => {
    if (!window.confirm('آیا از حذف این فعالیت مطمئن هستید؟')) return;
    await db.activities.delete(id);
    showToast('فعالیت حذف شد');
  };

  const handlePrintList = () => {
    const rowsHtml = filtered
      .map(
        (a, i) => `
      <tr>
        <td>${toPersianDigits(i + 1)}</td>
        <td><strong>${a.title}</strong></td>
        <td>${a.primaryDomain || '-'}</td>
        <td>${a.organization || ACTIVITY_CATEGORIES[a.category]}</td>
        <td>${formatJalaliReadable(a.date)}</td>
        <td>${STATUS_LABELS[a.status].label}</td>
      </tr>`
      )
      .join('');

    openPrintableReport({
      title: 'گزارش برنامه و فعالیت‌های پرورشی (تفکیک ساحت)',
      schoolName: settings?.schoolName || 'معاونت پرورشی مدرسه',
      subtitle: `تعداد کل موارد: ${toPersianDigits(filtered.length)}`,
      bodyHtml: `
        <table>
          <thead>
            <tr><th>ردیف</th><th>عنوان فعالیت</th><th>ساحت اصلی</th><th>تشکل / دسته</th><th>تاریخ</th><th>وضعیت</th></tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>`,
    });
  };

  return (
    <div className="space-y-5">
      {/* Smart suggestions and completed history */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <section className="glass-card p-4 space-y-3">
            <div className="flex items-center gap-2"><Sparkles className="w-5 h-5 text-amber-500" /><div>
              <h2 className="font-bold text-sm">پیشنهادهای هوشمند این روزها</h2><p className="text-[11px] text-slate-500">بر اساس مناسبت‌های تقویم مدرسه در ۴۵ روز آینده</p>
            </div></div>
            <div className="space-y-2">{occasionRecommendations.map((item) => {
              const done = isAlreadyDone(item.title);
              return <div key={`${item.occasionId}-${item.title}`} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                <div className="min-w-0"><div className="text-xs font-semibold">{item.title}</div><div className="text-[10px] text-slate-500 mt-1">{item.occasionTitle} · {item.daysAway === 0 ? 'امروز' : `${toPersianDigits(item.daysAway)} روز دیگر`}</div></div>
                {done ? <span className="shrink-0 text-[10px] text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> قبلاً انجام شده</span> :
                  <button onClick={() => { openNew(); setTitle(item.title); setPrimaryDomain(EDUCATIONAL_DOMAINS.includes(item.primaryDomain as never) ? item.primaryDomain : EDUCATIONAL_DOMAINS[0]); setOccasionId(item.occasionId); setDate(item.date); }} className="btn-secondary text-[10px] shrink-0">افزودن</button>}
              </div>;
            })}</div>
          </section>
          <section className="glass-card p-4 space-y-3">
            <div className="flex items-center gap-2"><History className="w-5 h-5 text-emerald-600" /><div>
              <h2 className="font-bold text-sm">فعالیت‌هایی که قبلاً انجام شده‌اند</h2><p className="text-[11px] text-slate-500">شامل فعالیت‌ها، مسابقات و اردوهای ثبت‌شده</p>
            </div></div>
            <div className="space-y-1.5 max-h-52 overflow-y-auto">{completedHistory.length === 0 ? <p className="text-xs text-slate-500 py-2">هنوز فعالیت تکمیل‌شده‌ای در سوابق ثبت نشده است. با تغییر وضعیت فعالیت، مسابقه یا اردو به «انجام‌شده»، اینجا نمایش داده می‌شود.</p> : completedHistory.slice(0, 12).map((item) => {
              <div key={`${item.kind}-${item.id}`} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                <span className="truncate">{item.title}</span><span className="text-[10px] text-emerald-700 dark:text-emerald-400 shrink-0">{item.kind} · انجام‌شده</span>
              </div>
            )})}</div>
          </section>
        </div>

      {/* Toolbar */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جست‌وجو در عنوان، تشکل یا مسئول..."
              className="input-field !pr-9"
            />
          </div>
          <select
            value={filterDomain}
            onChange={(e) => setFilterDomain(e.target.value)}
            className="input-field !w-auto"
          >
            <option value="all">همه ۶ ساحت</option>
            {EDUCATIONAL_DOMAINS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="input-field !w-auto"
          >
            <option value="all">همه دسته‌ها</option>
            {Object.entries(ACTIVITY_CATEGORIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="input-field !w-auto"
          >
            <option value="all">همه وضعیت‌ها</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigate({ moduleId: 'strategic', action: 'catalog' })}
            className="btn-secondary text-xs"
          >
            <BookMarked className="w-4 h-4 text-brand-600" />
            کاتالوگ ۱۶۹ فعالیت
          </button>
          <button onClick={handlePrintList} className="btn-secondary text-xs">
            <Printer className="w-4 h-4" />
            چاپ / PDF
          </button>
          <button onClick={openNew} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            فعالیت جدید
          </button>
        </div>
      </div>

      {/* Activities List */}
      {filtered.length === 0 ? (
        <div className="glass-card p-10 text-center text-sm text-slate-400">
          هیچ فعالیتی مطابق فیلتر انتخابی یافت نشد.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((act) => {
            const doneSubs = act.subtasks.filter((s) => s.done).length;
            const progress =
              act.subtasks.length > 0 ? Math.round((doneSubs / act.subtasks.length) * 100) : 0;

            return (
              <div key={act.id} className="glass-card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300">
                        {ACTIVITY_CATEGORIES[act.category] || 'فعالیت'}
                      </span>
                      {act.primaryDomain && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                          {act.primaryDomain}
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${STATUS_LABELS[act.status].color}`}
                      >
                        {STATUS_LABELS[act.status].label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEdit(act)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => removeActivity(act.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h3 className="font-bold text-base text-slate-900 dark:text-white mt-2.5">
                    {act.title}
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <span>تاریخ: {formatJalaliReadable(act.date)}</span>
                    {act.recurrence && act.recurrence !== 'once' && (
                      <span className="text-brand-700 dark:text-brand-400 font-semibold">
                        دوره: {RECURRENCE_LABELS[act.recurrence]}
                      </span>
                    )}
                    {act.organization && <span>تشکل: {act.organization}</span>}
                    {act.responsible && <span>مسئول: {act.responsible}</span>}
                  </div>

                  {act.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                      {act.description}
                    </p>
                  )}

                  {/* Checklist */}
                  {act.subtasks.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>مراحل اجرایی</span>
                        <span className="font-bold">{toPersianDigits(progress)}٪</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-brand-600 rounded-full transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="space-y-1.5 pt-1">
                        {act.subtasks.map((st) => (
                          <button
                            key={st.id}
                            onClick={() => toggleSubtask(act, st.id)}
                            className="w-full flex items-center gap-2 text-right text-xs hover:text-brand-700"
                          >
                            {st.done ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-300 shrink-0" />
                            )}
                            <span className={st.done ? 'line-through text-slate-400' : ''}>
                              {st.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Quick Status Switcher */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">
                    {act.participantStudentIds.length > 0
                      ? `${toPersianDigits(act.participantStudentIds.length)} دانش‌آموز همکار`
                      : 'بدون عضو اختصاصی'}
                  </span>
                  <select
                    value={act.status}
                    onChange={(e) => changeStatus(act.id, e.target.value as ActivityStatus)}
                    className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 font-semibold"
                  >
                    {Object.entries(STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'ویرایش فعالیت پرورشی' : 'ثبت فعالیت و رویداد جدید'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {/* Quick lookup from 169-item Catalog */}
          {!editing && (
            <div className="p-3 rounded-2xl bg-brand-50/60 dark:bg-brand-950/30 border border-brand-200/60 dark:border-brand-800/50 space-y-2">
              <label className="label-text !mb-1 text-brand-800 dark:text-brand-300">
                انتخاب سریع از بانک ۱۶۹ فعالیت استاندارد (اختیاری):
              </label>
              <input
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                className="input-field !py-2 text-xs"
                placeholder="جست‌وجو مثلاً: اعتکاف، کتابخانه، راهیان پیشرفت، مهارت نه گفتن..."
              />
              {catalogSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {catalogSuggestions.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => {
                        setTitle(item.title);
                        if (EDUCATIONAL_DOMAINS.includes(item.primaryDomain as never)) {
                          setPrimaryDomain(item.primaryDomain);
                        }
                        setCatalogSearch('');
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-brand-200 dark:border-brand-700 hover:bg-brand-100 transition-colors"
                    >
                      + {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="label-text">عنوان فعالیت *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field"
              placeholder="مثلاً: مراسم صبحگاه ویژه روز معلم"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="label-text">دسته فعالیت</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ActivityCategory)}
                className="input-field"
              >
                {Object.entries(ACTIVITY_CATEGORIES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">ساحت اصلی (سند تحول)</label>
              <select
                value={primaryDomain}
                onChange={(e) => setPrimaryDomain(e.target.value)}
                className="input-field"
              >
                {EDUCATIONAL_DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">تشکل / مجری مرتبط</label>
              <select
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="input-field"
              >
                <option value="">-- عمومی / معاونت پرورشی --</option>
                {STUDENT_ORGANIZATIONS.map((org) => (
                  <option key={org.id} value={org.name}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="label-text">دوره تکرار</label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as ActivityRecurrence)}
                className="input-field"
              >
                {Object.entries(RECURRENCE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">اولویت</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ActivityPriority)}
                className="input-field"
              >
                <option value="low">عادی</option>
                <option value="medium">متوسط</option>
                <option value="high">فوری / مهم</option>
              </select>
            </div>
            <div>
              <label className="label-text">وضعیت</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ActivityStatus)}
                className="input-field"
              >
                {Object.entries(STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <JalaliDatePicker label="تاریخ اجرا" value={date} onChange={setDate} required />
            </div>
            <div>
              <label className="label-text">ساعت اجرا</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="label-text">مسئول پیگیری / مجری</label>
            <input
              value={responsible}
              onChange={(e) => setResponsible(e.target.value)}
              className="input-field"
              placeholder="مثلاً: معاون پرورشی، شورای دانش‌آموزی، دبیر ورزش"
            />
          </div>

          <div>
            <label className="label-text">مراحل اجرا / چک‌لیست وظایف (هر خط یک مرحله)</label>
            <textarea
              rows={4}
              value={subtasksText}
              onChange={(e) => setSubtasksText(e.target.value)}
              className="input-field"
              placeholder={'هماهنگی سیستم صوتی\nانتخاب مجری و قاری\nتهیه جوایز و لوح تقدیر'}
            />
          </div>

          <div>
            <label className="label-text">شرح برنامه و یادداشت‌ها</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field"
            />
          </div>

          {students.length > 0 && (
            <div>
              <label className="label-text">دانش‌آموزان مشارکت‌کننده / عوامل اجرایی</label>
              <div className="max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 grid grid-cols-1 sm:grid-cols-2 gap-1">
                {students.map((st) => (
                  <label key={st.id} className="flex items-center gap-2 text-xs p-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={participantIds.includes(st.id)}
                      onChange={(e) => {
                        if (e.target.checked) setParticipantIds((p) => [...p, st.id]);
                        else setParticipantIds((p) => p.filter((id) => id !== st.id));
                      }}
                      className="rounded text-brand-600"
                    />
                    <span>{st.fullName}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              ذخیره فعالیت
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

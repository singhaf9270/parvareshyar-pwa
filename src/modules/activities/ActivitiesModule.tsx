import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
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
  formatJalaliReadable,
  generateId,
  getTodayJalaliString,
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
  ActivityStatus,
  ActivitySubtask,
} from '../../core/types';
import type { ModuleProps } from '../../core/types/module';

export const ACTIVITY_CATEGORIES: Record<ActivityCategory, string> = {
  morning: 'مراسم صبحگاه',
  celebration: 'جشن و مناسبت',
  camp: 'اردو و بازدید',
  prayer: 'نماز جماعت',
  quran: 'برنامه‌های قرآنی',
  exhibition: 'نمایشگاه',
  meeting: 'جلسات و شورا',
  competition: 'مسابقه',
  cultural: 'فرهنگی و هنری',
};

const STATUS_LABELS: Record<ActivityStatus, { label: string; color: string }> = {
  planned: { label: 'برنامه‌ریزی شده', color: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' },
  in_progress: { label: 'در حال اجرا', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  done: { label: 'انجام شده', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  cancelled: { label: 'لغو شده', color: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
};

export const ActivitiesModule: React.FC<ModuleProps> = ({
  incomingPayload,
  clearIncomingPayload,
}) => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const activities = useLiveQuery(() => db.activities.orderBy('date').reverse().toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('celebration');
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

  useEffect(() => {
    if (incomingPayload?.action === 'new') {
      const pre = incomingPayload.prefill ?? {};
      setEditing(null);
      setTitle(typeof pre.title === 'string' ? pre.title : '');
      setCategory((pre.category as ActivityCategory) || 'celebration');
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
      setModalOpen(true);
      clearIncomingPayload();
    }
  }, [incomingPayload, clearIncomingPayload]);

  const filtered = useMemo(() => {
    return activities.filter((a) => {
      if (filterStatus !== 'all' && a.status !== filterStatus) return false;
      if (filterCategory !== 'all' && a.category !== filterCategory) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          (a.responsible || '').toLowerCase().includes(q) ||
          (a.description || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activities, filterStatus, filterCategory, search]);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setCategory('celebration');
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
    setModalOpen(true);
  };

  const openEdit = (act: Activity) => {
    setEditing(act);
    setTitle(act.title);
    setCategory(act.category);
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
        <td>${ACTIVITY_CATEGORIES[a.category]}</td>
        <td>${formatJalaliReadable(a.date)}</td>
        <td>${a.responsible || '-'}</td>
        <td>${STATUS_LABELS[a.status].label}</td>
      </tr>`
      )
      .join('');

    openPrintableReport({
      title: 'گزارش برنامه و فعالیت‌های پرورشی',
      schoolName: settings?.schoolName || 'معاونت پرورشی مدرسه',
      subtitle: `تعداد کل موارد: ${toPersianDigits(filtered.length)}`,
      bodyHtml: `
        <table>
          <thead>
            <tr><th>ردیف</th><th>عنوان فعالیت</th><th>دسته</th><th>تاریخ</th><th>مسئول</th><th>وضعیت</th></tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>`,
    });
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جست‌وجو در عنوان، مسئول یا توضیحات..."
              className="input-field !pr-9"
            />
          </div>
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

        <div className="flex items-center gap-2">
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
                        {ACTIVITY_CATEGORIES[act.category]}
                      </span>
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
                    {act.time && <span>ساعت: {toPersianDigits(act.time)}</span>}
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
              <label className="label-text">نوع فعالیت</label>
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

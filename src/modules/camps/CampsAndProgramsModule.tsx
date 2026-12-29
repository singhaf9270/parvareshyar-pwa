import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  Circle,
  Compass,
  Heart,
  Plus,
  Pencil,
  Printer,
  Trash2,
  Users,
} from 'lucide-react';
import { db } from '../../core/db/database';
import {
  formatCurrencyToman,
  formatJalaliReadable,
  generateId,
  getTodayJalaliString,
  toPersianDigits,
} from '../../core/jalali/jalali';
import { openPrintableReport } from '../../core/export/printExporter';
import { useToast } from '../../core/hooks/useToast';
import { Modal } from '../../shared/components/Modal';
import { JalaliDatePicker } from '../../shared/components/JalaliDatePicker';
import type { CampTrip, PrayerRecord } from '../../core/types';
import type { ModuleProps } from '../../core/types/module';

export const CampsAndProgramsModule: React.FC<ModuleProps> = () => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const camps = useLiveQuery(() => db.camps.orderBy('date').reverse().toArray()) ?? [];
  const prayers = useLiveQuery(() => db.prayerRecords.orderBy('date').reverse().toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];
  const classrooms = useLiveQuery(() => db.classrooms.toArray()) ?? [];

  const [tab, setTab] = useState<'camps' | 'prayer'>('camps');
  const [campModalOpen, setCampModalOpen] = useState(false);
  const [prayerModalOpen, setPrayerModalOpen] = useState(false);
  const [manageCampId, setManageCampId] = useState<string | null>(null);
  const [editingCamp, setEditingCamp] = useState<CampTrip | null>(null);
  const [editingPrayer, setEditingPrayer] = useState<PrayerRecord | null>(null);

  // Camp form
  const [cTitle, setCTitle] = useState('');
  const [cDest, setCDest] = useState('');
  const [cDate, setCDate] = useState(getTodayJalaliString());
  const [cSupervisor, setCSupervisor] = useState('');
  const [cCost, setCCost] = useState('150000');

  // Prayer form
  const [pDate, setPDate] = useState(getTodayJalaliString());
  const [pImam, setPImam] = useState('');
  const [pMuezzinId, setPMuezzinId] = useState('');
  const [pCount, setPCount] = useState('60');
  const [pTopic, setPTopic] = useState('');

  const classMap = useMemo(() => new Map(classrooms.map((c) => [c.id, c.name])), [classrooms]);
  const activeCamp = camps.find((c) => c.id === manageCampId) ?? null;

  const avgPrayerAttendance = useMemo(() => {
    if (prayers.length === 0) return 0;
    return Math.round(prayers.reduce((acc, p) => acc + p.attendeeCount, 0) / prayers.length);
  }, [prayers]);

  const openCampEditor = (camp: CampTrip) => {
    setEditingCamp(camp); setCTitle(camp.title); setCDest(camp.destination); setCDate(camp.date);
    setCSupervisor(camp.supervisor); setCCost(String(camp.estimatedCostPerStudent)); setCampModalOpen(true);
  };

  const handleCreateCamp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cTitle.trim()) return;
    const id = editingCamp?.id || generateId('cmp');
    const details = { title: cTitle.trim(), destination: cDest.trim(), date: cDate, supervisor: cSupervisor.trim() || 'معاون پرورشی', estimatedCostPerStudent: Number(cCost) || 0 };
    if (editingCamp) await db.camps.update(editingCamp.id, details);
    else await db.camps.put({ id, ...details, status: 'planning', checklist: [
      { id: generateId('chk'), title: 'دریافت مجوز اداری اردو', done: false },
      { id: generateId('chk'), title: 'هماهنگی اتوبوس و بیمه حوادث', done: false },
      { id: generateId('chk'), title: 'جمع‌آوری کامل رضایت‌نامه اولیا', done: false },
      { id: generateId('chk'), title: 'آماده‌سازی جعبه کمک‌های اولیه', done: false },
    ], participants: [], createdAt: new Date().toISOString() });
    setCTitle(''); setCDest(''); setEditingCamp(null); setCampModalOpen(false); setManageCampId(id);
    showToast(editingCamp ? 'مشخصات اردو ویرایش شد؛ چک‌لیست و شرکت‌کنندگان حفظ شدند.' : 'اردوی جدید ثبت شد');
  };

  const toggleCampCheck = async (camp: CampTrip, checkId: string) => {
    const next = camp.checklist.map((item) =>
      item.id === checkId ? { ...item, done: !item.done } : item
    );
    await db.camps.update(camp.id, { checklist: next });
  };

  const toggleStudentInCamp = async (camp: CampTrip, studentId: string) => {
    const exists = camp.participants.some((p) => p.studentId === studentId);
    if (exists) {
      await db.camps.update(camp.id, {
        participants: camp.participants.filter((p) => p.studentId !== studentId),
      });
    } else {
      const st = students.find((s) => s.id === studentId);
      if (!st) return;
      await db.camps.update(camp.id, {
        participants: [
          ...camp.participants,
          {
            studentId: st.id,
            studentName: st.fullName,
            classLabel: classMap.get(st.classId) || '-',
            consentReceived: false,
            feePaid: false,
            attended: false,
          },
        ],
      });
    }
  };

  const toggleParticipantFlag = async (
    camp: CampTrip,
    studentId: string,
    field: 'consentReceived' | 'feePaid' | 'attended'
  ) => {
    await db.camps.update(camp.id, {
      participants: camp.participants.map((p) =>
        p.studentId === studentId ? { ...p, [field]: !p[field] } : p
      ),
    });
  };

  const printCampManifest = (camp: CampTrip) => {
    const rows = camp.participants
      .map(
        (p, i) => `
      <tr>
        <td>${toPersianDigits(i + 1)}</td>
        <td>${p.studentName}</td>
        <td>${p.classLabel}</td>
        <td>${p.consentReceived ? 'دریافت شده ✓' : 'ناقص'}</td>
        <td>${p.feePaid ? 'پرداخت شده ✓' : 'بدهکار'}</td>
        <td></td>
      </tr>`
      )
      .join('');

    openPrintableReport({
      title: `فهرست اعزام و رضایت‌نامه: ${camp.title}`,
      schoolName: settings?.schoolName || 'معاونت پرورشی مدرسه',
      subtitle: `مقصد: ${camp.destination} | تاریخ: ${formatJalaliReadable(camp.date)} | سرپرست: ${camp.supervisor}`,
      bodyHtml: `
        <table>
          <thead>
            <tr><th>ردیف</th><th>نام دانش‌آموز</th><th>کلاس</th><th>رضایت‌نامه ولی</th><th>هزینه اردو</th><th>امضا / حضور</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>`,
    });
  };

  const openPrayerEditor = (record: PrayerRecord) => {
    setEditingPrayer(record); setPDate(record.date); setPImam(record.imamName); setPMuezzinId(record.muezzinStudentId || '');
    setPCount(String(record.attendeeCount)); setPTopic(record.topic || ''); setPrayerModalOpen(true);
  };

  const handleAddPrayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const muezzin = students.find((s) => s.id === pMuezzinId);
    const values = { date: pDate, imamName: pImam.trim() || 'امام جماعت مدرسه', muezzinStudentId: muezzin?.id, muezzinName: muezzin?.fullName, attendeeCount: Number(pCount) || 0, topic: pTopic.trim() || undefined };
    if (editingPrayer) await db.prayerRecords.update(editingPrayer.id, values);
    else await db.prayerRecords.put({ id: generateId('pry'), ...values, createdAt: new Date().toISOString() });
    setPTopic(''); setEditingPrayer(null); setPrayerModalOpen(false);
    showToast(editingPrayer ? 'گزارش نماز جماعت ویرایش شد.' : 'گزارش نماز جماعت ثبت شد');
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('camps')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'camps'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Compass className="w-4 h-4" />
            اردوها و بازدیدها ({toPersianDigits(camps.length)})
          </button>
          <button
            onClick={() => setTab('prayer')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'prayer'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Heart className="w-4 h-4" />
            نماز جماعت و محافل ({toPersianDigits(prayers.length)})
          </button>
        </div>

        {tab === 'camps' ? (
          <button onClick={() => setCampModalOpen(true)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            برنامه‌ریزی اردوی جدید
          </button>
        ) : (
          <button onClick={() => setPrayerModalOpen(true)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            ثبت گزارش نماز جماعت
          </button>
        )}
      </div>

      {/* TAB 1: CAMPS */}
      {tab === 'camps' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3">
            {camps.length === 0 ? (
              <div className="glass-card p-8 text-center text-sm text-slate-400">
                هنوز اردویی ثبت نشده است.
              </div>
            ) : (
              camps.map((camp) => {
                const consentCount = camp.participants.filter((p) => p.consentReceived).length;
                return (
                  <div
                    key={camp.id}
                    onClick={() => setManageCampId(camp.id)}
                    className={`glass-card p-4 cursor-pointer transition-all ${
                      activeCamp?.id === camp.id
                        ? 'border-brand-500 ring-2 ring-brand-500/20'
                        : 'hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-sm">{camp.title}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          مقصد: {camp.destination} • {formatJalaliReadable(camp.date)}
                        </p>
                      </div>
                      <button onClick={(e) => { e.stopPropagation(); openCampEditor(camp); }} className="p-1.5 rounded-lg hover:bg-brand-50 text-brand-700" title="ویرایش اردو"><Pencil className="w-4 h-4" /></button>
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (!window.confirm('حذف این اردو؟')) return;
                          await db.camps.delete(camp.id);
                          if (manageCampId === camp.id) setManageCampId(null);
                        }}
                        className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3 mt-3 text-[11px] text-slate-500">
                      <span>شرکت‌کننده: {toPersianDigits(camp.participants.length)} نفر</span>
                      <span>رضایت‌نامه: {toPersianDigits(consentCount)}/{toPersianDigits(camp.participants.length)}</span>
                      <span>هزینه: {formatCurrencyToman(camp.estimatedCostPerStudent)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7">
            {!activeCamp ? (
              <div className="glass-card p-10 text-center text-sm text-slate-400">
                یک اردو را از فهرست انتخاب کنید تا چک‌لیست ایمنی و وضعیت رضایت‌نامه دانش‌آموزان را مدیریت کنید.
              </div>
            ) : (
              <div className="glass-card p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="font-black text-base">{activeCamp.title}</h3>
                    <p className="text-xs text-slate-500">
                      سرپرست: {activeCamp.supervisor} • تاریخ: {formatJalaliReadable(activeCamp.date)}
                    </p>
                  </div>
                  <button
                    onClick={() => printCampManifest(activeCamp)}
                    className="btn-secondary text-xs"
                  >
                    <Printer className="w-4 h-4" />
                    چاپ لیست اعزام (PDF)
                  </button>
                </div>

                {/* Safety Checklist */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 mb-2">چک‌لیست اداری و ایمنی اردو</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeCamp.checklist.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => toggleCampCheck(activeCamp, item.id)}
                        className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs text-right"
                      >
                        {item.done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-300 shrink-0" />
                        )}
                        <span className={item.done ? 'line-through text-slate-400' : ''}>
                          {item.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Participants & Consent Tracker */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 mb-2">
                    وضعیت رضایت‌نامه، هزینه و حضور دانش‌آموزان ({toPersianDigits(activeCamp.participants.length)} نفر)
                  </h4>
                  {activeCamp.participants.length > 0 && (
                    <div className="overflow-x-auto mb-3">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                            <th className="py-2 text-right">دانش‌آموز</th>
                            <th className="py-2 text-center">رضایت‌نامه</th>
                            <th className="py-2 text-center">هزینه</th>
                            <th className="py-2 text-center">حضور</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeCamp.participants.map((p) => (
                            <tr key={p.studentId} className="border-b border-slate-100 dark:border-slate-800">
                              <td className="py-2 font-semibold">
                                {p.studentName} <span className="text-slate-400">({p.classLabel})</span>
                              </td>
                              <td className="py-2 text-center">
                                <input
                                  type="checkbox"
                                  checked={p.consentReceived}
                                  onChange={() =>
                                    toggleParticipantFlag(activeCamp, p.studentId, 'consentReceived')
                                  }
                                  className="rounded text-brand-600"
                                />
                              </td>
                              <td className="py-2 text-center">
                                <input
                                  type="checkbox"
                                  checked={p.feePaid}
                                  onChange={() =>
                                    toggleParticipantFlag(activeCamp, p.studentId, 'feePaid')
                                  }
                                  className="rounded text-brand-600"
                                />
                              </td>
                              <td className="py-2 text-center">
                                <input
                                  type="checkbox"
                                  checked={p.attended}
                                  onChange={() =>
                                    toggleParticipantFlag(activeCamp, p.studentId, 'attended')
                                  }
                                  className="rounded text-brand-600"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Add/Remove students quick selector */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <div className="text-[11px] font-bold text-slate-500 mb-2 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      افزودن یا حذف از لیست دانش‌آموزان مدرسه:
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                      {students.map((st) => {
                        const inCamp = activeCamp.participants.some((p) => p.studentId === st.id);
                        return (
                          <button
                            key={st.id}
                            onClick={() => toggleStudentInCamp(activeCamp, st.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                              inCamp
                                ? 'bg-brand-700 text-white'
                                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {inCamp ? '✓ ' : '+ '}
                            {st.fullName}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CONGREGATIONAL PRAYER */}
      {tab === 'prayer' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-card p-4">
              <div className="text-xs text-slate-500">تعداد نوبت‌های ثبت‌شده</div>
              <div className="text-2xl font-black text-brand-700 mt-1">
                {toPersianDigits(prayers.length)} نوبت
              </div>
            </div>
            <div className="glass-card p-4">
              <div className="text-xs text-slate-500">میانگین شرکت‌کنندگان نماز جماعت</div>
              <div className="text-2xl font-black text-amber-600 mt-1">
                {toPersianDigits(avgPrayerAttendance)} نفر
              </div>
            </div>
            <div className="glass-card p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500">گزارش چاپی نماز</div>
                <div className="text-xs font-bold mt-1">قابل ارائه به ستاد اقامه نماز</div>
              </div>
              <button
                onClick={() => {
                  const rows = prayers
                    .map(
                      (p, i) => `
                    <tr>
                      <td>${toPersianDigits(i + 1)}</td>
                      <td>${formatJalaliReadable(p.date)}</td>
                      <td>${p.imamName}</td>
                      <td>${p.muezzinName || '-'}</td>
                      <td>${toPersianDigits(p.attendeeCount)} نفر</td>
                      <td>${p.topic || '-'}</td>
                    </tr>`
                    )
                    .join('');
                  openPrintableReport({
                    title: 'گزارش اقامه نماز جماعت آموزشگاه',
                    schoolName: settings?.schoolName || 'معاونت پرورشی',
                    subtitle: `میانگین حضور: ${toPersianDigits(avgPrayerAttendance)} دانش‌آموز`,
                    bodyHtml: `<table><thead><tr><th>ردیف</th><th>تاریخ</th><th>امام جماعت</th><th>مؤذن</th><th>تعداد حاضرین</th><th>موضوع بین دو نماز</th></tr></thead><tbody>${rows}</tbody></table>`,
                  });
                }}
                className="btn-secondary text-xs"
              >
                <Printer className="w-4 h-4" />
                چاپ
              </button>
            </div>
          </div>

          <div className="glass-card overflow-x-auto">
            {prayers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                هنوز گزارشی برای نماز جماعت ثبت نشده است.
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-3 px-4 text-right">تاریخ</th>
                    <th className="py-3 px-4 text-right">امام جماعت</th>
                    <th className="py-3 px-4 text-right">مؤذن / مکبر</th>
                    <th className="py-3 px-4 text-center">تعداد حاضرین</th>
                    <th className="py-3 px-4 text-right">موضوع احکام / گفتگو</th>
                    <th className="py-3 px-4 text-left">حذف</th>
                  </tr>
                </thead>
                <tbody>
                  {prayers.map((p) => (
                    <tr key={p.id} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-3 px-4 font-bold">{formatJalaliReadable(p.date)}</td>
                      <td className="py-3 px-4">{p.imamName}</td>
                      <td className="py-3 px-4">{p.muezzinName || '-'}</td>
                      <td className="py-3 px-4 text-center font-bold text-brand-700">
                        {toPersianDigits(p.attendeeCount)} نفر
                      </td>
                      <td className="py-3 px-4">{p.topic || '-'}</td>
                      <td className="py-3 px-4 text-left">
                        <button onClick={() => openPrayerEditor(p)} className="p-1.5 text-brand-700 hover:bg-brand-50 rounded-lg" title="ویرایش گزارش"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => { if (window.confirm('این گزارش حذف شود؟')) db.prayerRecords.delete(p.id); }} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg" title="حذف"><Trash2 className="w-4 h-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Create Camp Modal */}
      <Modal open={campModalOpen} onClose={() => { setCampModalOpen(false); setEditingCamp(null); }} title={editingCamp ? 'ویرایش مشخصات اردو' : 'برنامه‌ریزی اردوی جدید'}>
        <form onSubmit={handleCreateCamp} className="space-y-4">
          <div>
            <label className="label-text">عنوان اردو / بازدید *</label>
            <input
              required
              value={cTitle}
              onChange={(e) => setCTitle(e.target.value)}
              className="input-field"
              placeholder="مثلاً: بازدید از پارک علم و فناوری"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">مقصد *</label>
              <input
                required
                value={cDest}
                onChange={(e) => setCDest(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">سرپرست اردو</label>
              <input
                value={cSupervisor}
                onChange={(e) => setCSupervisor(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <JalaliDatePicker label="تاریخ اجرا" value={cDate} onChange={setCDate} required />
            <div>
              <label className="label-text">هزینه هر دانش‌آموز (تومان)</label>
              <input
                type="number"
                value={cCost}
                onChange={(e) => setCCost(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCampModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              {editingCamp ? 'ذخیره تغییرات' : 'ثبت اردو'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Prayer Modal */}
      <Modal open={prayerModalOpen} onClose={() => { setPrayerModalOpen(false); setEditingPrayer(null); }} title={editingPrayer ? 'ویرایش گزارش نماز جماعت' : 'ثبت گزارش نماز جماعت'}>
        <form onSubmit={handleAddPrayer} className="space-y-4">
          <JalaliDatePicker label="تاریخ اقامه" value={pDate} onChange={setPDate} required />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">امام جماعت</label>
              <input
                required
                value={pImam}
                onChange={(e) => setPImam(e.target.value)}
                className="input-field"
                placeholder="نام روحانی یا معلم پیش‌نماز"
              />
            </div>
            <div>
              <label className="label-text">تعداد شرکت‌کنندگان</label>
              <input
                type="number"
                min={0}
                required
                value={pCount}
                onChange={(e) => setPCount(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-text">مؤذن / مکبر دانش‌آموز</label>
            <select
              value={pMuezzinId}
              onChange={(e) => setPMuezzinId(e.target.value)}
              className="input-field"
            >
              <option value="">-- انتخاب از دانش‌آموزان --</option>
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">موضوع احکام یا سخنرانی کوتاه</label>
            <input
              value={pTopic}
              onChange={(e) => setPTopic(e.target.value)}
              className="input-field"
              placeholder="مثلاً: داستان اخلاقی یا آموزش وضو"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPrayerModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              {editingPrayer ? 'ذخیره تغییرات' : 'ثبت گزارش'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  CheckCircle2,
  Heart,
  Image as ImageIcon,
  Plus,
  Pencil,
  Printer,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { db } from '../../core/db/database';
import {
  HONOR_WALL_BADGES,
  LEAGUE_SCORING_RULES,
  MONTHLY_STUDENT_ROLES,
  WEEKLY_MISSIONS_POOL,
} from '../../core/data/parvareshCatalog';
import {
  exportLeagueStandingsPosterPNG,
  shareOrDownloadImage,
} from '../../core/export/graphicExporter';
import { openPrintableReport } from '../../core/export/printExporter';
import {
  JALALI_MONTHS,
  formatJalaliReadable,
  generateId,
  getTodayJalali,
  getTodayJalaliString,
  toPersianDigits,
} from '../../core/jalali/jalali';
import { useToast } from '../../core/hooks/useToast';
import { Modal } from '../../shared/components/Modal';
import type { ModuleProps } from '../../core/types/module';

export const StudentEngagementModule: React.FC<ModuleProps> = ({ onNavigate }) => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const classrooms = useLiveQuery(() => db.classrooms.toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];
  const leaguePoints = useLiveQuery(() => db.leaguePoints.orderBy('createdAt').reverse().toArray()) ?? [];
  const studentRoles = useLiveQuery(() => db.studentRoles.orderBy('createdAt').reverse().toArray()) ?? [];
  const goodDeeds = useLiveQuery(() => db.goodDeeds.orderBy('createdAt').reverse().toArray()) ?? [];
  const honorWall = useLiveQuery(() => db.honorWall.orderBy('createdAt').reverse().toArray()) ?? [];

  const today = getTodayJalali();
  const currentMonthKey = `${today.jy}/${String(today.jm).padStart(2, '0')}`;
  const currentMonthLabel = `${JALALI_MONTHS[today.jm - 1]} ${toPersianDigits(today.jy)}`;

  const [tab, setTab] = useState<'league' | 'roles' | 'deeds'>('league');
  const [leagueMonthFilter, setLeagueMonthFilter] = useState<string>('all');
  const [editingLeaguePointId, setEditingLeaguePointId] = useState<string | null>(null);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [editingDeedId, setEditingDeedId] = useState<string | null>(null);
  const [editingHonorId, setEditingHonorId] = useState<string | null>(null);

  // League quick award form
  const [awardClassId, setAwardClassId] = useState('');
  const [awardCriterion, setAwardCriterion] = useState<string>(LEAGUE_SCORING_RULES[0].label);
  const [awardPoints, setAwardPoints] = useState<number>(LEAGUE_SCORING_RULES[0].points);
  const [awardNote, setAwardNote] = useState('');

  // Role assignment modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleTitle, setRoleTitle] = useState<string>(MONTHLY_STUDENT_ROLES[0]);
  const [roleStudentId, setRoleStudentId] = useState('');
  const [roleStudentName, setRoleStudentName] = useState('');
  const [roleClassLabel, setRoleClassLabel] = useState('');

  // Good deed modal & Honor wall modal
  const [deedModalOpen, setDeedModalOpen] = useState(false);
  const [deedText, setDeedText] = useState('');
  const [deedStudentName, setDeedStudentName] = useState('');
  const [deedAnonymous, setDeedAnonymous] = useState(false);

  const [honorModalOpen, setHonorModalOpen] = useState(false);
  const [honorBadge, setHonorBadge] = useState<string>(HONOR_WALL_BADGES[0]);
  const [honorStudentId, setHonorStudentId] = useState('');
  const [honorStudentName, setHonorStudentName] = useState('');
  const [honorClassLabel, setHonorClassLabel] = useState('');
  const [honorReason, setHonorReason] = useState('');

  const classMap = useMemo(() => new Map(classrooms.map((c) => [c.id, c.name])), [classrooms]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonthKey]);
    leaguePoints.forEach((p) => set.add(p.monthKey));
    return Array.from(set).sort().reverse();
  }, [leaguePoints, currentMonthKey]);

  const filteredPoints = useMemo(
    () =>
      leaguePoints.filter(
        (p) => leagueMonthFilter === 'all' || p.monthKey === leagueMonthFilter
      ),
    [leaguePoints, leagueMonthFilter]
  );

  const leaderboard = useMemo(() => {
    const totals = new Map<
      string,
      { classId: string; className: string; totalPoints: number; eventsCount: number }
    >();
    classrooms.forEach((c) => {
      totals.set(c.id, { classId: c.id, className: c.name, totalPoints: 0, eventsCount: 0 });
    });
    filteredPoints.forEach((rec) => {
      const prev = totals.get(rec.classId) ?? {
        classId: rec.classId,
        className: rec.className,
        totalPoints: 0,
        eventsCount: 0,
      };
      prev.totalPoints += rec.points;
      prev.eventsCount += 1;
      totals.set(rec.classId, prev);
    });
    return Array.from(totals.values()).sort(
      (a, b) => b.totalPoints - a.totalPoints || a.className.localeCompare(b.className, 'fa')
    );
  }, [classrooms, filteredPoints]);

  const handleAddLeaguePoints = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClassId = awardClassId || classrooms[0]?.id;
    if (!targetClassId) {
      showToast('ابتدا از بخش «دانش‌آموزان و تشکل‌ها» حداقل یک کلاس ثبت کنید.', 'error');
      return;
    }
    const cls = classrooms.find((c) => c.id === targetClassId);
    const values = { classId: targetClassId, className: cls?.name || 'کلاس', criterion: awardCriterion, points: Number(awardPoints) || 0, note: awardNote.trim() || undefined };
    if (editingLeaguePointId) await db.leaguePoints.update(editingLeaguePointId, values);
    else await db.leaguePoints.put({ id: generateId('lgp'), ...values, date: getTodayJalaliString(), monthKey: currentMonthKey, createdAt: new Date().toISOString() });
    setAwardNote(''); setEditingLeaguePointId(null);
    showToast(editingLeaguePointId ? 'امتیاز ویرایش شد.' : `+${toPersianDigits(awardPoints)} امتیاز برای کلاس ${cls?.name} ثبت شد!`);
  };

  const handleExportLeaguePoster = async () => {
    if (leaderboard.length === 0) {
      showToast('هنوز کلاسی در جدول لیگ وجود ندارد.', 'error');
      return;
    }
    const rows = leaderboard.map((row, i) => ({
      rank: i + 1,
      name: row.className,
      primaryStat: `${toPersianDigits(row.totalPoints)} امتیاز`,
      secondaryStat: `${toPersianDigits(row.eventsCount)} ثبت فعالیت`,
    }));
    const blob = await exportLeagueStandingsPosterPNG({
      title: 'لیگ پرورشی کلاس‌های مدرسه',
      subtitle:
        leagueMonthFilter === 'all'
          ? `جدول رده‌بندی کل سال تحصیلی ${settings?.academicYear || '۱۴۰۵-۱۴۰۶'}`
          : `رده‌بندی ماه ${toPersianDigits(leagueMonthFilter)}`,
      schoolName: settings?.schoolName || 'دبستان رازی',
      dateStr: getTodayJalaliString(),
      rows,
    });
    const res = await shareOrDownloadImage(blob, 'league-parvaresh-poster.png', 'لیگ پرورشی مدرسه');
    showToast(
      res === 'shared'
        ? 'پوستر لیگ پرورشی به اشتراک گذاشته شد'
        : 'پوستر گرافیکی کلاس برتر پرورشی (PNG) دانلود شد'
    );
  };

  const openRoleEditor = (role: (typeof studentRoles)[number]) => {
    setEditingRoleId(role.id); setRoleTitle(role.roleTitle); setRoleStudentId(role.studentId || '');
    setRoleStudentName(role.studentName); setRoleClassLabel(role.classLabel); setRoleModalOpen(true);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleStudentName.trim()) return;
    const values = { roleTitle, studentId: roleStudentId || undefined, studentName: roleStudentName.trim(), classLabel: roleClassLabel.trim() || '-' };
    if (editingRoleId) await db.studentRoles.update(editingRoleId, values);
    else await db.studentRoles.put({ id: generateId('rol'), ...values, monthLabel: currentMonthLabel, active: true, createdAt: new Date().toISOString() });
    setRoleStudentId(''); setRoleStudentName(''); setRoleClassLabel(''); setEditingRoleId(null); setRoleModalOpen(false);
    showToast(editingRoleId ? 'مسئولیت دانش‌آموزی ویرایش شد.' : 'مسئولیت دانش‌آموزی ثبت شد');
  };

  const printMissionCards = () => {
    const activeRoles = studentRoles.filter((r) => r.active);
    if (activeRoles.length === 0) {
      showToast('هیچ مسئولیت فعالی برای چاپ کارت مأموریت وجود ندارد.', 'error');
      return;
    }
    const cardsHtml = activeRoles
      .map(
        (r) => `
      <div style="border:2px solid #0f766e; border-radius:14px; padding:14px; background:#f0fdfa; page-break-inside:avoid;">
        <div style="font-size:11px; color:#0f766e; font-weight:700;">کارت مأموریت ماهانه • ${settings?.schoolName || 'دبستان رازی'}</div>
        <div style="font-size:17px; font-weight:900; color:#0f172a; margin:6px 0;">${r.roleTitle}</div>
        <div style="font-size:14px; font-weight:700; color:#115e59;">دانش‌آموز: ${r.studentName} (${r.classLabel})</div>
        <div style="font-size:11px; color:#475569; margin-top:6px;">دوره مأموریت: ${r.monthLabel}</div>
      </div>`
      )
      .join('');

    openPrintableReport({
      title: 'کارت‌های مأموریت ماهانه دانش‌آموزان',
      schoolName: settings?.schoolName || 'دبستان رازی',
      subtitle: `تعداد کارت‌ها: ${toPersianDigits(activeRoles.length)} — آماده برش و اهدا در مراسم صبحگاه`,
      bodyHtml: `<div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">${cardsHtml}</div>`,
    });
  };

  const openDeedEditor = (deed: (typeof goodDeeds)[number]) => {
    setEditingDeedId(deed.id); setDeedText(deed.text); setDeedStudentName(deed.studentName || ''); setDeedAnonymous(deed.isAnonymous); setDeedModalOpen(true);
  };

  const handleSaveDeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deedText.trim()) return;
    const values = { text: deedText.trim(), studentName: deedAnonymous ? undefined : deedStudentName.trim() || undefined, isAnonymous: deedAnonymous };
    if (editingDeedId) await db.goodDeeds.update(editingDeedId, values);
    else await db.goodDeeds.put({ id: generateId('gd'), ...values, date: getTodayJalaliString(), readInMorning: false, createdAt: new Date().toISOString() });
    setDeedText(''); setDeedStudentName(''); setDeedAnonymous(false); setEditingDeedId(null); setDeedModalOpen(false);
    showToast(editingDeedId ? 'یادداشت کار خوب ویرایش شد.' : 'کار خوب جدید در صندوق ثبت شد ❤️');
  };

  const openHonorEditor = (entry: (typeof honorWall)[number]) => {
    setEditingHonorId(entry.id); setHonorBadge(entry.badgeTitle); setHonorStudentId(entry.studentId || '');
    setHonorStudentName(entry.studentName); setHonorClassLabel(entry.classLabel); setHonorReason(entry.reason); setHonorModalOpen(true);
  };

  const handleSaveHonor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!honorStudentName.trim()) return;
    const values = { badgeTitle: honorBadge, studentId: honorStudentId || undefined, studentName: honorStudentName.trim(), classLabel: honorClassLabel.trim() || '-', reason: honorReason.trim() || `برگزیده محور ${honorBadge}` };
    if (editingHonorId) await db.honorWall.update(editingHonorId, values);
    else await db.honorWall.put({ id: generateId('hnr'), ...values, date: getTodayJalaliString(), createdAt: new Date().toISOString() });
    setHonorStudentId(''); setHonorStudentName(''); setHonorClassLabel(''); setHonorReason(''); setEditingHonorId(null); setHonorModalOpen(false);
    showToast(editingHonorId ? 'اطلاعات دیوار افتخار ویرایش شد.' : 'دانش‌آموز با افتخار روی دیوار افتخار مدرسه ثبت شد!');
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTab('league')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'league'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            لیگ پرورشی کلاس‌ها
          </button>
          <button
            onClick={() => setTab('roles')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'roles'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            مسئولیت‌های ماهانه ({toPersianDigits(studentRoles.filter((r) => r.active).length)})
          </button>
          <button
            onClick={() => setTab('deeds')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'deeds'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Heart className="w-4 h-4 text-rose-500" />
            صندوق کارهای خوب و دیوار افتخار
          </button>
        </div>
      </div>

      {/* TAB 1: CLASSROOM PARVARESH LEAGUE */}
      {tab === 'league' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Quick Point Awarding Panel */}
          <form onSubmit={handleAddLeaguePoints} className="lg:col-span-5 glass-card p-5 space-y-4">
            <div>
              <h3 className="font-black text-base">ثبت امتیاز جدید در لیگ پرورشی</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                هر ماه کلاس برتر پرورشی مدرسه بر اساس جمع امتیازها معرفی می‌شود.
              </p>
            </div>

            <div>
              <label className="label-text">انتخاب کلاس</label>
              <select
                value={awardClassId || classrooms[0]?.id || ''}
                onChange={(e) => setAwardClassId(e.target.value)}
                className="input-field"
              >
                {classrooms.length === 0 && <option value="">ابتدا در بخش دانش‌آموزان کلاس بسازید</option>}
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-text">محور امتیازدهی (کلیک سریع)</label>
              <div className="grid grid-cols-2 gap-2">
                {LEAGUE_SCORING_RULES.map((rule) => {
                  const selected = awardCriterion === rule.label;
                  return (
                    <button
                      key={rule.label}
                      type="button"
                      onClick={() => {
                        setAwardCriterion(rule.label);
                        setAwardPoints(rule.points);
                      }}
                      className={`p-2.5 rounded-xl border text-right text-xs flex items-center justify-between transition-all ${
                        selected
                          ? 'border-brand-600 bg-brand-50 dark:bg-brand-950/60 text-brand-800 dark:text-brand-200 font-bold'
                          : 'border-slate-200 dark:border-slate-700 hover:border-brand-300'
                      }`}
                    >
                      <span className="truncate">{rule.label}</span>
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 font-black">
                        +{toPersianDigits(rule.points)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="label-text">امتیاز</label>
                <input
                  type="number"
                  value={awardPoints}
                  onChange={(e) => setAwardPoints(Number(e.target.value))}
                  className="input-field text-center font-black"
                />
              </div>
              <div className="col-span-2">
                <label className="label-text">توضیح کوتاه (اختیاری)</label>
                <input
                  value={awardNote}
                  onChange={(e) => setAwardNote(e.target.value)}
                  className="input-field"
                  placeholder="مثلاً: نظم عالی صف صبحگاه"
                />
              </div>
            </div>

            <button type="submit" className="btn-primary w-full">
              <Star className="w-4 h-4 text-amber-300" />
              ثبت امتیاز برای کلاس
            </button>
          </form>

          {/* Leaderboard & Recent History */}
          <div className="lg:col-span-7 space-y-4">
            <div className="glass-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-black text-base">جدول رده‌بندی لیگ پرورشی کلاس‌ها</h3>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={leagueMonthFilter}
                    onChange={(e) => setLeagueMonthFilter(e.target.value)}
                    className="input-field !w-auto !py-1.5 text-xs"
                  >
                    <option value="all">کل سال تحصیلی</option>
                    {availableMonths.map((mk) => (
                      <option key={mk} value={mk}>
                        ماه {toPersianDigits(mk)}
                      </option>
                    ))}
                  </select>
                  <button onClick={handleExportLeaguePoster} className="btn-primary !py-1.5 text-xs">
                    <ImageIcon className="w-4 h-4" />
                    پوستر کلاس برتر
                  </button>
                </div>
              </div>

              {leaderboard.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  کلاسی ثبت نشده است.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {leaderboard.map((row, idx) => (
                    <div
                      key={row.classId}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                        idx === 0 && row.totalPoints > 0
                          ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-100 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm ${
                            idx === 0
                              ? 'bg-amber-400 text-slate-950'
                              : idx === 1
                                ? 'bg-slate-300 text-slate-900'
                                : idx === 2
                                  ? 'bg-orange-300 text-slate-900'
                                  : 'bg-white dark:bg-slate-900 text-slate-500'
                          }`}
                        >
                          {toPersianDigits(idx + 1)}
                        </div>
                        <div>
                          <div className="font-bold text-sm">{row.className}</div>
                          <div className="text-[11px] text-slate-500">
                            {toPersianDigits(row.eventsCount)} امتیاز ثبت‌شده
                          </div>
                        </div>
                      </div>
                      <div className="text-lg font-black text-brand-700 dark:text-brand-400">
                        {toPersianDigits(row.totalPoints)} <span className="text-xs font-medium">امتیاز</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Point Log */}
            <div className="glass-card p-4">
              <h4 className="font-bold text-xs text-slate-500 mb-2.5">آخرین امتیازهای ثبت‌شده</h4>
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {filteredPoints.slice(0, 15).map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50"
                  >
                    <div className="truncate">
                      <span className="font-bold">{rec.className}</span> — {rec.criterion}
                      {rec.note && <span className="text-slate-400"> ({rec.note})</span>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-black text-emerald-600">+{toPersianDigits(rec.points)}</span>
                      <button onClick={() => { setEditingLeaguePointId(rec.id); setAwardClassId(rec.classId); setAwardCriterion(rec.criterion); setAwardPoints(rec.points); setAwardNote(rec.note || ''); }} className="text-brand-700 hover:text-brand-900" title="ویرایش امتیاز"><Pencil className="w-3.5 h-3.5" /></button>
                      <button
                        onClick={() => { if (window.confirm('این امتیاز حذف شود؟')) db.leaguePoints.delete(rec.id); }}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MONTHLY STUDENT ROLES & MISSION CARDS */}
      {tab === 'roles' && (
        <div className="space-y-4">
          <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-black text-base">مسئولیت‌های کوچک و چرخشی دانش‌آموزی</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                هر دانش‌آموز یک نقش واقعی در مدرسه (یار نماز، کتابخانه، نظم، خبرنگار پانا...) + چاپ کارت مأموریت
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={printMissionCards} className="btn-secondary text-xs">
                <Printer className="w-4 h-4" />
                چاپ کارت‌های مأموریت
              </button>
              <button onClick={() => setRoleModalOpen(true)} className="btn-primary text-xs">
                <Plus className="w-4 h-4" />
                واگذاری مسئولیت جدید
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {studentRoles.length === 0 ? (
              <div className="sm:col-span-2 lg:col-span-3 glass-card p-10 text-center text-sm text-slate-400">
                هنوز مسئولیتی واگذار نشده است. با دکمه بالا نقش‌های ماهانه را به دانش‌آموزان بسپارید.
              </div>
            ) : (
              studentRoles.map((role) => (
                <div
                  key={role.id}
                  className={`glass-card p-4 flex flex-col justify-between gap-3 ${
                    !role.active ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="px-2.5 py-0.5 rounded-lg bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 text-[11px] font-bold">
                        {role.roleTitle}
                      </span>
                      <h4 className="font-black text-base mt-2">{role.studentName}</h4>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {role.classLabel} • دوره: {role.monthLabel}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                    <button onClick={() => openRoleEditor(role)} className="p-1.5 text-brand-700 hover:bg-brand-50 rounded-lg" title="ویرایش مسئولیت"><Pencil className="w-4 h-4" /></button>
                    <button
                      onClick={() => { if (window.confirm('این مسئولیت حذف شود؟')) db.studentRoles.delete(role.id); }}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <button
                      onClick={() => db.studentRoles.update(role.id, { active: !role.active })}
                      className="font-bold text-brand-700 dark:text-brand-400 hover:underline"
                    >
                      {role.active ? 'پایان دوره (بایگانی)' : 'فعال‌سازی مجدد'}
                    </button>
                    <span className={role.active ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                      {role.active ? 'فعال' : 'تکمیل‌شده'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Weekly Missions Inspiration Strip */}
          <div className="glass-card p-4">
            <h4 className="font-bold text-xs text-slate-500 mb-2 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" />
              بانک مأموریت‌های هفتگی پیشنهادی (کلیک برای تبدیل به فعالیت مدرسه):
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {WEEKLY_MISSIONS_POOL.map((m) => (
                <button
                  key={m}
                  onClick={() =>
                    onNavigate({
                      moduleId: 'activities',
                      action: 'new',
                      prefill: {
                        title: `مأموریت هفته: ${m}`,
                        category: 'skills',
                        primaryDomain: 'اعتقادی، عبادی و اخلاقی',
                        recurrence: 'weekly',
                      },
                    })
                  }
                  className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-xs font-medium hover:bg-amber-100"
                >
                  + {m}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GOOD DEEDS BOX & HONOR WALL */}
      {tab === 'deeds' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Good Deeds Box */}
          <div className="lg:col-span-6 glass-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-base flex items-center gap-2">
                  <Heart className="w-5 h-5 text-rose-500" />
                  صندوق کارهای خوب («امروز چه کار خوبی دیدی؟»)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  یادداشت کارهای نیک دانش‌آموزان برای قرائت در صبحگاه پایان هفته
                </p>
              </div>
              <button onClick={() => setDeedModalOpen(true)} className="btn-primary !py-2 text-xs">
                <Plus className="w-4 h-4" />
                ثبت کار خوب
              </button>
            </div>

            <div className="space-y-2.5">
              {goodDeeds.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  هنوز یادداشتی در صندوق ثبت نشده است.
                </p>
              ) : (
                goodDeeds.map((d) => (
                  <div
                    key={d.id}
                    className={`p-3.5 rounded-2xl border space-y-2 ${
                      d.readInMorning
                        ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-75'
                        : 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-900'
                    }`}
                  >
                    <p className="text-xs font-medium leading-relaxed text-slate-800 dark:text-slate-100">
                      «{d.text}»
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {d.isAnonymous ? 'ناشناس' : d.studentName || 'دانش‌آموز'} •{' '}
                        {formatJalaliReadable(d.date)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button onClick={() => openDeedEditor(d)} className="text-brand-700" title="ویرایش یادداشت"><Pencil className="w-3.5 h-3.5" /></button>
                        <button
                          onClick={() =>
                            db.goodDeeds.update(d.id, { readInMorning: !d.readInMorning })
                          }
                          className="inline-flex items-center gap-1 font-bold text-brand-700 dark:text-brand-400"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {d.readInMorning ? 'خوانده شد ✓' : 'تیک قرائت صبحگاه'}
                        </button>
                        <button
                          onClick={() => { if (window.confirm('این یادداشت حذف شود؟')) db.goodDeeds.delete(d.id); }}
                          className="text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Honor Wall */}
          <div className="lg:col-span-6 glass-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-base flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  دیوار افتخار «بچه‌های موفق {settings?.schoolName || 'دبستان رازی'}»
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  تشویق دانش‌آموزان در محورهای اخلاقی، کتاب‌خوانی، خلاقیت و همکاری (فراتر از نمره)
                </p>
              </div>
              <button onClick={() => setHonorModalOpen(true)} className="btn-primary !py-2 text-xs">
                <Plus className="w-4 h-4" />
                ثبت افتخار
              </button>
            </div>

            <div className="space-y-2.5">
              {honorWall.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  هنوز افتخاری روی دیوار ثبت نشده است.
                </p>
              ) : (
                honorWall.map((h) => (
                  <div
                    key={h.id}
                    className="p-3.5 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded-md bg-amber-200/70 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-[10px] font-black">
                        🏅 {h.badgeTitle}
                      </span>
                      <div className="font-bold text-sm mt-1.5">
                        {h.studentName}{' '}
                        <span className="text-xs font-normal text-slate-500">({h.classLabel})</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{h.reason}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button
                        onClick={() =>
                          onNavigate({
                            moduleId: 'awards',
                            action: 'certificate',
                            prefill: {
                              recipientName: h.studentName,
                              studentId: h.studentId,
                              classLabel: h.classLabel,
                              title: `دیوار افتخار مدرسه — ${h.badgeTitle}`,
                              rankLabel: h.badgeTitle,
                              category: 'ethics',
                            },
                          })
                        }
                        className="text-[11px] font-bold text-brand-700 dark:text-brand-400 hover:underline"
                      >
                        صدور لوح تقدیر
                      </button>
                      <button onClick={() => openHonorEditor(h)} className="text-brand-700 p-1" title="ویرایش افتخار"><Pencil className="w-3.5 h-3.5" /></button>
                      <button
                        onClick={() => { if (window.confirm('این افتخار حذف شود؟')) db.honorWall.delete(h.id); }}
                        className="text-rose-500 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Assign Role Modal */}
      <Modal open={roleModalOpen} onClose={() => { setRoleModalOpen(false); setEditingRoleId(null); }} title={editingRoleId ? 'ویرایش مسئولیت دانش‌آموز' : 'واگذاری مسئولیت ماهانه دانش‌آموز'}>
        <form onSubmit={handleSaveRole} className="space-y-4">
          <div>
            <label className="label-text">عنوان مسئولیت</label>
            <select
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              className="input-field"
            >
              {MONTHLY_STUDENT_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          {students.length > 0 && (
            <div>
              <label className="label-text">انتخاب از دانش‌آموزان ثبت‌شده</label>
              <select
                value={roleStudentId}
                onChange={(e) => {
                  const sid = e.target.value;
                  setRoleStudentId(sid);
                  const st = students.find((s) => s.id === sid);
                  if (st) {
                    setRoleStudentName(st.fullName);
                    setRoleClassLabel(classMap.get(st.classId) || '');
                  }
                }}
                className="input-field"
              >
                <option value="">-- انتخاب سریع --</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({classMap.get(st.classId) || '-'})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">نام دانش‌آموز *</label>
              <input
                required
                value={roleStudentName}
                onChange={(e) => setRoleStudentName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">کلاس</label>
              <input
                value={roleClassLabel}
                onChange={(e) => setRoleClassLabel(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRoleModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              {editingRoleId ? 'ذخیره تغییرات' : 'ثبت مسئولیت'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Good Deed Modal */}
      <Modal open={deedModalOpen} onClose={() => { setDeedModalOpen(false); setEditingDeedId(null); }} title={editingDeedId ? 'ویرایش یادداشت کار خوب' : 'ثبت یادداشت در صندوق کارهای خوب'}>
        <form onSubmit={handleSaveDeed} className="space-y-4">
          <div>
            <label className="label-text">امروز چه کار خوبی دیدی؟ *</label>
            <textarea
              rows={3}
              required
              value={deedText}
              onChange={(e) => setDeedText(e.target.value)}
              className="input-field"
              placeholder="مثلاً: امیر مدادش را به دوستش داد و کمک کرد دفترش را پیدا کند..."
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={deedAnonymous}
              onChange={(e) => setDeedAnonymous(e.target.checked)}
              className="rounded text-brand-600"
            />
            ثبت به‌صورت ناشناس
          </label>
          {!deedAnonymous && (
            <div>
              <label className="label-text">نام دانش‌آموز (اختیاری)</label>
              <input
                value={deedStudentName}
                onChange={(e) => setDeedStudentName(e.target.value)}
                className="input-field"
              />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeedModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              {editingDeedId ? 'ذخیره تغییرات' : 'ثبت در صندوق'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Honor Wall Modal */}
      <Modal open={honorModalOpen} onClose={() => { setHonorModalOpen(false); setEditingHonorId(null); }} title={editingHonorId ? 'ویرایش افتخار دانش‌آموز' : 'ثبت دانش‌آموز روی دیوار افتخار مدرسه'}>
        <form onSubmit={handleSaveHonor} className="space-y-4">
          <div>
            <label className="label-text">عنوان افتخار</label>
            <select
              value={honorBadge}
              onChange={(e) => setHonorBadge(e.target.value)}
              className="input-field"
            >
              {HONOR_WALL_BADGES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          {students.length > 0 && (
            <div>
              <label className="label-text">انتخاب از دانش‌آموزان</label>
              <select
                value={honorStudentId}
                onChange={(e) => {
                  const sid = e.target.value;
                  setHonorStudentId(sid);
                  const st = students.find((s) => s.id === sid);
                  if (st) {
                    setHonorStudentName(st.fullName);
                    setHonorClassLabel(classMap.get(st.classId) || '');
                  }
                }}
                className="input-field"
              >
                <option value="">-- انتخاب سریع --</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({classMap.get(st.classId) || '-'})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">نام دانش‌آموز *</label>
              <input
                required
                value={honorStudentName}
                onChange={(e) => setHonorStudentName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">کلاس</label>
              <input
                value={honorClassLabel}
                onChange={(e) => setHonorClassLabel(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-text">دلیل انتخاب</label>
            <input
              value={honorReason}
              onChange={(e) => setHonorReason(e.target.value)}
              className="input-field"
              placeholder="شرح کوتاه رفتار یا موفقیت..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setHonorModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              {editingHonorId ? 'ذخیره تغییرات' : 'ثبت روی دیوار افتخار'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

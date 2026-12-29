import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  CheckSquare,
  Compass,
  Edit3,
  Eye,
  GraduationCap,
  Plus,
  Printer,
  Search,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { db } from '../../core/db/database';
import { generateId, toPersianDigits } from '../../core/jalali/jalali';
import { openPrintableReport } from '../../core/export/printExporter';
import { useToast } from '../../core/hooks/useToast';
import { Modal } from '../../shared/components/Modal';
import type { GroupRoleType, Student } from '../../core/types';
import type { ModuleProps } from '../../core/types/module';

const GROUP_TYPES: Record<GroupRoleType, string> = {
  council: 'شورای دانش‌آموزی',
  basij: 'بسیج دانش‌آموزی',
  pishtazan: 'سازمان دانش‌آموزی / پیشتازان',
  red_crescent: 'هلال احمر دانش‌آموزی',
  islamic_assoc: 'انجمن اسلامی دانش‌آموزی',
  heyat: 'هیئت مذهبی مدرسه',
  jihadi: 'گروه‌های جهادی',
  quran: 'گروه قرآنی و یاران نماز',
  sport: 'تیم ورزشی',
  cultural: 'گروه سرود، هنری و رسانه',
  other: 'سایر گروه‌ها',
};

export const StudentsModule: React.FC<ModuleProps> = () => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const classrooms = useLiveQuery(() => db.classrooms.toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];
  const groups = useLiveQuery(() => db.studentGroups.toArray()) ?? [];
  const activities = useLiveQuery(() => db.activities.toArray()) ?? [];
  const tournaments = useLiveQuery(() => db.tournaments.toArray()) ?? [];
  const camps = useLiveQuery(() => db.camps.toArray()) ?? [];
  const awards = useLiveQuery(() => db.awards.toArray()) ?? [];

  const [tab, setTab] = useState<'students' | 'classes' | 'groups'>('students');
  const [search, setSearch] = useState('');
  const [filterClassId, setFilterClassId] = useState('all');

  // Modals
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [inspectStudent, setInspectStudent] = useState<Student | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editingClass, setEditingClass] = useState<string | null>(null);
  const [editingGroup, setEditingGroup] = useState<string | null>(null);

  // Forms
  const [stuName, setStuName] = useState('');
  const [stuClassId, setStuClassId] = useState('');
  const [stuCode, setStuCode] = useState('');
  const [stuTalents, setStuTalents] = useState('');
  const [stuGroupIds, setStuGroupIds] = useState<string[]>([]);
  const [stuNotes, setStuNotes] = useState('');

  const [bulkClassId, setBulkClassId] = useState('');
  const [bulkNamesText, setBulkNamesText] = useState('');

  const [clsName, setClsName] = useState('');
  const [clsGrade, setClsGrade] = useState('');
  const [clsAdvisor, setClsAdvisor] = useState('');

  const [grpName, setGrpName] = useState('');
  const [grpType, setGrpType] = useState<GroupRoleType>('council');
  const [grpDesc, setGrpDesc] = useState('');

  const classMap = useMemo(() => new Map(classrooms.map((c) => [c.id, c])), [classrooms]);
  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);

  const filteredStudents = useMemo(() => {
    return students
      .filter((s) => {
        if (filterClassId !== 'all' && s.classId !== filterClassId) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return (
            s.fullName.toLowerCase().includes(q) ||
            (s.code || '').includes(q) ||
            s.talents.some((t) => t.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'fa'));
  }, [students, filterClassId, search]);

  const openNewStudent = () => {
    setEditingStudent(null);
    setStuName('');
    setStuClassId(classrooms[0]?.id ?? '');
    setStuCode('');
    setStuTalents('');
    setStuGroupIds([]);
    setStuNotes('');
    setStudentModalOpen(true);
  };

  const openEditStudent = (st: Student) => {
    setEditingStudent(st);
    setStuName(st.fullName);
    setStuClassId(st.classId);
    setStuCode(st.code || '');
    setStuTalents(st.talents.join('، '));
    setStuGroupIds(st.groupIds || []);
    setStuNotes(st.notes || '');
    setStudentModalOpen(true);
  };

  const saveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuName.trim()) return;
    const talents = stuTalents
      .split(/[،,]/)
      .map((t) => t.trim())
      .filter(Boolean);

    if (editingStudent) {
      await db.students.update(editingStudent.id, {
        fullName: stuName.trim(),
        classId: stuClassId,
        code: stuCode.trim() || undefined,
        talents,
        groupIds: stuGroupIds,
        notes: stuNotes.trim() || undefined,
      });
      showToast('اطلاعات دانش‌آموز ویرایش شد');
    } else {
      await db.students.put({
        id: generateId('stu'),
        fullName: stuName.trim(),
        classId: stuClassId,
        code: stuCode.trim() || undefined,
        talents,
        groupIds: stuGroupIds,
        notes: stuNotes.trim() || undefined,
        createdAt: new Date().toISOString(),
      });
      showToast('دانش‌آموز جدید ثبت شد');
    }
    setStudentModalOpen(false);
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const names = bulkNamesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (names.length === 0) return;

    const now = new Date().toISOString();
    const records: Student[] = names.map((fullName) => ({
      id: generateId('stu'),
      fullName,
      classId: bulkClassId || classrooms[0]?.id || '',
      talents: [],
      groupIds: [],
      createdAt: now,
    }));

    await db.students.bulkPut(records);
    setBulkNamesText('');
    setBulkModalOpen(false);
    showToast(`${toPersianDigits(records.length)} دانش‌آموز به‌صورت گروهی ثبت شدند`);
  };

  const openClassEditor = (cls: (typeof classrooms)[number]) => {
    setEditingClass(cls.id); setClsName(cls.name); setClsGrade(cls.grade); setClsAdvisor(cls.advisor || ''); setClassModalOpen(true);
  };

  const saveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim()) return;
    const values = { name: clsName.trim(), grade: clsGrade.trim() || 'عمومی', advisor: clsAdvisor.trim() || undefined };
    if (editingClass) {
      await db.classrooms.update(editingClass, values);
      const oldClass = classrooms.find((c) => c.id === editingClass);
      if (oldClass && oldClass.name !== values.name) {
        await db.leaguePoints.where('classId').equals(editingClass).modify({ className: values.name });
        await db.camps.toCollection().modify((camp) => { camp.participants = camp.participants.map((p) => p.classLabel === oldClass.name ? { ...p, classLabel: values.name } : p); });
      }
    } else await db.classrooms.put({ id: generateId('cls'), ...values, createdAt: new Date().toISOString() });
    setClsName(''); setClsGrade(''); setClsAdvisor(''); setEditingClass(null); setClassModalOpen(false);
    showToast(editingClass ? 'مشخصات کلاس ویرایش شد.' : 'کلاس جدید ثبت شد');
  };

  const openGroupEditor = (grp: (typeof groups)[number]) => {
    setEditingGroup(grp.id); setGrpName(grp.name); setGrpType(grp.type); setGrpDesc(grp.description || ''); setGroupModalOpen(true);
  };

  const saveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grpName.trim()) return;
    const values = { name: grpName.trim(), type: grpType, description: grpDesc.trim() || undefined };
    if (editingGroup) await db.studentGroups.update(editingGroup, values);
    else await db.studentGroups.put({ id: generateId('grp'), ...values, createdAt: new Date().toISOString() });
    setGrpName(''); setGrpDesc(''); setEditingGroup(null); setGroupModalOpen(false);
    showToast(editingGroup ? 'مشخصات گروه ویرایش شد.' : 'تشکل / گروه جدید ایجاد شد');
  };

  const handlePrintStudents = () => {
    const rows = filteredStudents
      .map(
        (s, i) => `
      <tr>
        <td>${toPersianDigits(i + 1)}</td>
        <td><strong>${s.fullName}</strong></td>
        <td>${classMap.get(s.classId)?.name || '-'}</td>
        <td>${s.talents.join('، ') || '-'}</td>
        <td>${s.groupIds.map((gid) => groupMap.get(gid)?.name).filter(Boolean).join('، ') || '-'}</td>
      </tr>`
      )
      .join('');

    openPrintableReport({
      title: 'فهرست دانش‌آموزان و استعدادهای پرورشی',
      schoolName: settings?.schoolName || 'معاونت پرورشی مدرسه',
      subtitle: `تعداد: ${toPersianDigits(filteredStudents.length)} نفر`,
      bodyHtml: `
        <table>
          <thead>
            <tr><th>ردیف</th><th>نام و نام خانوادگی</th><th>کلاس</th><th>استعدادها و علایق</th><th>گروه‌ها و تشکل‌ها</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>`,
    });
  };

  // Compute live portfolio for inspected student
  const studentPortfolio = useMemo(() => {
    if (!inspectStudent) return null;
    return {
      activities: activities.filter((a) => a.participantStudentIds.includes(inspectStudent.id)),
      tournaments: tournaments.filter((t) =>
        t.participants.some((p) => p.studentId === inspectStudent.id)
      ),
      camps: camps.filter((c) => c.participants.some((p) => p.studentId === inspectStudent.id)),
      awards: awards.filter((a) => a.studentId === inspectStudent.id),
    };
  }, [inspectStudent, activities, tournaments, camps, awards]);

  return (
    <div className="space-y-5">
      {/* Privacy Notice & Tabs */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('students')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
              tab === 'students'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            دانش‌آموزان ({toPersianDigits(students.length)})
          </button>
          <button
            onClick={() => setTab('classes')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
              tab === 'classes'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            کلاس‌ها ({toPersianDigits(classrooms.length)})
          </button>
          <button
            onClick={() => setTab('groups')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
              tab === 'groups'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            تشکل‌ها و شورا ({toPersianDigits(groups.length)})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'students' && (
            <>
              <button onClick={handlePrintStudents} className="btn-secondary text-xs">
                <Printer className="w-4 h-4" />
                چاپ لیست
              </button>
              <button
                onClick={() => {
                  setBulkClassId(classrooms[0]?.id ?? '');
                  setBulkModalOpen(true);
                }}
                className="btn-secondary text-xs"
              >
                ورود گروهی اسامی
              </button>
              <button onClick={openNewStudent} className="btn-primary text-xs">
                <Plus className="w-4 h-4" />
                دانش‌آموز جدید
              </button>
            </>
          )}
          {tab === 'classes' && (
            <button onClick={() => setClassModalOpen(true)} className="btn-primary text-xs">
              <Plus className="w-4 h-4" />
              افزودن کلاس
            </button>
          )}
          {tab === 'groups' && (
            <button onClick={() => setGroupModalOpen(true)} className="btn-primary text-xs">
              <Plus className="w-4 h-4" />
              {editingGroup ? 'ذخیره تغییرات' : 'ایجاد گروه'} / تشکل
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: STUDENTS */}
      {tab === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جست‌وجوی نام، کد یا استعداد (مثلاً قرآن، فوتسال)..."
                className="input-field !pr-9"
              />
            </div>
            <select
              value={filterClassId}
              onChange={(e) => setFilterClassId(e.target.value)}
              className="input-field !w-auto"
            >
              <option value="all">همه کلاس‌ها</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="glass-card overflow-x-auto">
            {filteredStudents.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                دانش‌آموزی ثبت نشده یا مطابق جست‌وجو یافت نشد.
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 bg-slate-50/70 dark:bg-slate-800/40">
                    <th className="py-3 px-4 text-right">نام دانش‌آموز</th>
                    <th className="py-3 px-4 text-right">کلاس</th>
                    <th className="py-3 px-4 text-right">استعدادها و توانمندی‌ها</th>
                    <th className="py-3 px-4 text-right">تشکل‌ها و گروه‌ها</th>
                    <th className="py-3 px-4 text-left">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((st) => (
                    <tr
                      key={st.id}
                      className="border-b border-slate-100 dark:border-slate-800 last:border-0 hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        {st.fullName}
                        {st.code && (
                          <span className="mr-2 text-[10px] text-slate-400 font-normal">
                            #{toPersianDigits(st.code)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">{classMap.get(st.classId)?.name || 'تعیین نشده'}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {st.talents.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded-md bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 text-[11px]"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {st.groupIds.map((gid) => (
                            <span
                              key={gid}
                              className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px]"
                            >
                              {groupMap.get(gid)?.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setInspectStudent(st)}
                            className="p-1.5 rounded-lg hover:bg-brand-50 text-brand-700"
                            title="پرونده مشارکت پرورشی"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEditStudent(st)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                            title="ویرایش"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={async () => {
                              if (!window.confirm(`حذف ${st.fullName}؟`)) return;
                              await db.students.delete(st.id);
                              showToast('دانش‌آموز حذف شد');
                            }}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CLASSROOMS */}
      {tab === 'classes' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {classrooms.map((cls) => {
            const count = students.filter((s) => s.classId === cls.id).length;
            return (
              <div key={cls.id} className="glass-card p-5 flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-700">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">{cls.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{cls.grade}</p>
                    {cls.advisor && (
                      <p className="text-xs text-slate-500 mt-1">مربی / مشاور کلاس: {cls.advisor}</p>
                    )}
                    <p className="text-xs font-bold text-brand-700 dark:text-brand-400 mt-2">
                      {toPersianDigits(count)} دانش‌آموز
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                <button onClick={() => openClassEditor(cls)} className="p-1.5 rounded-lg hover:bg-brand-50 text-brand-700" title="ویرایش کلاس"><Edit3 className="w-4 h-4" /></button>
                <button
                  onClick={async () => {
                    if (!window.confirm(`حذف کلاس ${cls.name}؟`)) return;
                    await db.classrooms.delete(cls.id);
                    showToast('کلاس حذف شد');
                  }}
                  className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: GROUPS & COUNCILS */}
      {tab === 'groups' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {groups.map((grp) => {
            const members = students.filter((s) => s.groupIds.includes(grp.id));
            return (
              <div key={grp.id} className="glass-card p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                      {GROUP_TYPES[grp.type]}
                    </span>
                    <h3 className="font-bold text-base mt-1.5">{grp.name}</h3>
                    {grp.description && (
                      <p className="text-xs text-slate-500 mt-1">{grp.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                  <button onClick={() => openGroupEditor(grp)} className="p-1.5 rounded-lg hover:bg-brand-50 text-brand-700" title="ویرایش گروه"><Edit3 className="w-4 h-4" /></button>
                  <button
                    onClick={async () => {
                      if (!window.confirm(`حذف گروه ${grp.name}؟`)) return;
                      await db.studentGroups.delete(grp.id);
                      showToast('گروه حذف شد');
                    }}
                    className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-bold text-slate-500 mb-2">
                    اعضا ({toPersianDigits(members.length)} نفر)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {members.length === 0 ? (
                      <span className="text-xs text-slate-400">
                        از بخش ویرایش دانش‌آموزان، عضو اضافه کنید.
                      </span>
                    ) : (
                      members.map((m) => (
                        <span
                          key={m.id}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-medium"
                        >
                          {m.fullName}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Student Modal */}
      <Modal
        open={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        title={editingStudent ? 'ویرایش اطلاعات دانش‌آموز' : 'ثبت دانش‌آموز جدید'}
        subtitle="رعایت حداقل‌گرایی و حریم خصوصی: تنها اطلاعات لازم برای برنامه‌های پرورشی ذخیره می‌شود."
      >
        <form onSubmit={saveStudent} className="space-y-4">
          <div>
            <label className="label-text">نام و نام خانوادگی *</label>
            <input
              required
              value={stuName}
              onChange={(e) => setStuName(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">کلاس</label>
              <select
                value={stuClassId}
                onChange={(e) => setStuClassId(e.target.value)}
                className="input-field"
              >
                <option value="">-- بدون کلاس --</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">کد کلاسی / شناسه (اختیاری)</label>
              <input
                value={stuCode}
                onChange={(e) => setStuCode(e.target.value)}
                className="input-field"
                placeholder="مثلاً 9012"
              />
            </div>
          </div>
          <div>
            <label className="label-text">استعدادها و علایق (با ویرگول جدا کنید)</label>
            <input
              value={stuTalents}
              onChange={(e) => setStuTalents(e.target.value)}
              className="input-field"
              placeholder="قرائت قرآن، فوتسال، خوشنویسی، اجرا"
            />
          </div>
          {groups.length > 0 && (
            <div>
              <label className="label-text">عضویت در تشکل‌ها و گروه‌ها</label>
              <div className="flex flex-wrap gap-2">
                {groups.map((g) => (
                  <label
                    key={g.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={stuGroupIds.includes(g.id)}
                      onChange={(e) => {
                        if (e.target.checked) setStuGroupIds((p) => [...p, g.id]);
                        else setStuGroupIds((p) => p.filter((id) => id !== g.id));
                      }}
                      className="rounded text-brand-600"
                    />
                    <span>{g.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStudentModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              ذخیره
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Import Modal */}
      <Modal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        title="ورود گروهی اسامی دانش‌آموزان"
        subtitle="می‌توانید لیست اسامی یک کلاس را مستقیم از فایل اکسل یا ورد کپی و در کادر زیر وارد کنید."
      >
        <form onSubmit={handleBulkImport} className="space-y-4">
          <div>
            <label className="label-text">کلاس مقصد</label>
            <select
              value={bulkClassId}
              onChange={(e) => setBulkClassId(e.target.value)}
              className="input-field"
            >
              <option value="">-- بدون کلاس --</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">اسامی دانش‌آموزان (در هر خط یک نام)</label>
            <textarea
              rows={7}
              required
              value={bulkNamesText}
              onChange={(e) => setBulkNamesText(e.target.value)}
              className="input-field"
              placeholder={'امیرعلی محمدی\nرضا کریمی\nمهدی حسینی'}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBulkModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              ثبت گروهی
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Class Modal */}
      <Modal open={classModalOpen} onClose={() => { setClassModalOpen(false); setEditingClass(null); }} title={editingClass ? 'ویرایش کلاس' : 'افزودن کلاس جدید'}>
        <form onSubmit={saveClass} className="space-y-4">
          <div>
            <label className="label-text">نام کلاس *</label>
            <input
              required
              value={clsName}
              onChange={(e) => setClsName(e.target.value)}
              className="input-field"
              placeholder="مثلاً: هشتم ۲ (فارابی)"
            />
          </div>
          <div>
            <label className="label-text">پایه تحصیلی</label>
            <input
              value={clsGrade}
              onChange={(e) => setClsGrade(e.target.value)}
              className="input-field"
              placeholder="مثلاً: پایه هشتم"
            />
          </div>
          <div>
            <label className="label-text">نام مربی / دبیر راهنما (اختیاری)</label>
            <input
              value={clsAdvisor}
              onChange={(e) => setClsAdvisor(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setClassModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              {editingClass ? 'ذخیره تغییرات' : 'ثبت کلاس'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Group Modal */}
      <Modal open={groupModalOpen} onClose={() => { setGroupModalOpen(false); setEditingGroup(null); }} title={editingGroup ? 'ویرایش گروه / تشکل' : 'ایجاد تشکل یا گروه دانش‌آموزی'}>
        <form onSubmit={saveGroup} className="space-y-4">
          <div>
            <label className="label-text">نام گروه / تشکل *</label>
            <input
              required
              value={grpName}
              onChange={(e) => setGrpName(e.target.value)}
              className="input-field"
              placeholder="مثلاً: گروه سرود مدرسه یا کمیته کتابخانه"
            />
          </div>
          <div>
            <label className="label-text">نوع گروه</label>
            <select
              value={grpType}
              onChange={(e) => setGrpType(e.target.value as GroupRoleType)}
              className="input-field"
            >
              {Object.entries(GROUP_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">توضیحات</label>
            <textarea
              rows={2}
              value={grpDesc}
              onChange={(e) => setGrpDesc(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setGroupModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              ایجاد گروه
            </button>
          </div>
        </form>
      </Modal>

      {/* Live Student Participation Portfolio Modal */}
      <Modal
        open={Boolean(inspectStudent)}
        onClose={() => setInspectStudent(null)}
        title={inspectStudent ? `پرونده مشارکت پرورشی: ${inspectStudent.fullName}` : ''}
        subtitle={inspectStudent ? classMap.get(inspectStudent.classId)?.name : ''}
      >
        {inspectStudent && studentPortfolio && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="p-3 rounded-xl bg-brand-50 dark:bg-brand-950/40">
                <CheckSquare className="w-4 h-4 mx-auto text-brand-700 mb-1" />
                <div className="font-black text-base">{toPersianDigits(studentPortfolio.activities.length)}</div>
                <div className="text-slate-500">فعالیت</div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40">
                <Trophy className="w-4 h-4 mx-auto text-amber-600 mb-1" />
                <div className="font-black text-base">{toPersianDigits(studentPortfolio.tournaments.length)}</div>
                <div className="text-slate-500">مسابقه</div>
              </div>
              <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40">
                <Compass className="w-4 h-4 mx-auto text-sky-600 mb-1" />
                <div className="font-black text-base">{toPersianDigits(studentPortfolio.camps.length)}</div>
                <div className="text-slate-500">اردو</div>
              </div>
              <div className="p-3 rounded-xl bg-violet-50 dark:bg-violet-950/40">
                <Award className="w-4 h-4 mx-auto text-violet-600 mb-1" />
                <div className="font-black text-base">{toPersianDigits(studentPortfolio.awards.length)}</div>
                <div className="text-slate-500">تقدیرنامه</div>
              </div>
            </div>

            {studentPortfolio.awards.length > 0 && (
              <div>
                <h4 className="font-bold mb-1.5">افتخارات و لوح‌های تقدیر:</h4>
                <ul className="space-y-1">
                  {studentPortfolio.awards.map((aw) => (
                    <li key={aw.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                      {aw.title} ({aw.rankLabel || 'برگزیده'})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {studentPortfolio.tournaments.length > 0 && (
              <div>
                <h4 className="font-bold mb-1.5">مسابقات شرکت‌کرده:</h4>
                <ul className="space-y-1">
                  {studentPortfolio.tournaments.map((t) => (
                    <li key={t.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                      {t.title}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {studentPortfolio.activities.length === 0 &&
              studentPortfolio.tournaments.length === 0 &&
              studentPortfolio.camps.length === 0 &&
              studentPortfolio.awards.length === 0 && (
                <div className="text-center py-4 text-slate-400">
                  هنوز مشارکتی برای این دانش‌آموز در ماژول‌های دیگر ثبت نشده است.
                </div>
              )}
          </div>
        )}
      </Modal>
    </div>
  );
};

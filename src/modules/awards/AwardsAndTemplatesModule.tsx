import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  BookOpen,
  Download,
  Plus,
  Pencil,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { db } from '../../core/db/database';
import {
  exportCertificatePNG,
  renderCertificateToCanvas,
  shareOrDownloadImage,
} from '../../core/export/graphicExporter';
import {
  formatJalaliReadable,
  generateId,
  getTodayJalaliString,
  toPersianDigits,
} from '../../core/jalali/jalali';
import { useToast } from '../../core/hooks/useToast';
import { Modal } from '../../shared/components/Modal';
import { JalaliDatePicker } from '../../shared/components/JalaliDatePicker';
import type { ActivityCategory, AwardRecord } from '../../core/types';
import type { ModuleProps } from '../../core/types/module';

export const AwardsAndTemplatesModule: React.FC<ModuleProps> = ({
  onNavigate,
  incomingPayload,
  clearIncomingPayload,
}) => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const awards = useLiveQuery(() => db.awards.orderBy('createdAt').reverse().toArray()) ?? [];
  const templates = useLiveQuery(() => db.templates.toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];
  const classrooms = useLiveQuery(() => db.classrooms.toArray()) ?? [];

  const [tab, setTab] = useState<'certificates' | 'templates'>('certificates');
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingAwardId, setEditingAwardId] = useState<string | null>(null);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);

  // Certificate Designer state
  const [studentId, setStudentId] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [classLabel, setClassLabel] = useState('');
  const [title, setTitle] = useState('مسابقات فرهنگی و هنری مدرسه');
  const [rankLabel, setRankLabel] = useState('رتبه اول');
  const [reason, setReason] = useState(
    'بدین‌وسیله از تلاش ارزشمند، تعهد اخلاقی و درخشش شما در برنامه‌های پرورشی آموزشگاه صمیمانه تقدیر و تشکر می‌گردد.'
  );
  const [date, setDate] = useState(getTodayJalaliString());
  const [category, setCategory] = useState<AwardRecord['category']>('cultural');
  const [theme, setTheme] = useState<'emerald' | 'gold' | 'navy'>('emerald');

  // New Template form state
  const [tplTitle, setTplTitle] = useState('');
  const [tplCat, setTplCat] = useState<ActivityCategory>('celebration');
  const [tplDesc, setTplDesc] = useState('');
  const [tplSteps, setTplSteps] = useState('');

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const classMap = useMemo(() => new Map(classrooms.map((c) => [c.id, c.name])), [classrooms]);

  useEffect(() => {
    if (incomingPayload?.action === 'certificate') {
      const pre = incomingPayload.prefill ?? {};
      setTab('certificates');
      if (typeof pre.recipientName === 'string') setRecipientName(pre.recipientName);
      if (typeof pre.studentId === 'string') setStudentId(pre.studentId);
      if (typeof pre.classLabel === 'string') setClassLabel(pre.classLabel);
      if (typeof pre.title === 'string') setTitle(pre.title);
      if (typeof pre.rankLabel === 'string') setRankLabel(pre.rankLabel);
      if (typeof pre.category === 'string') setCategory(pre.category as AwardRecord['category']);
      clearIncomingPayload();
    }
  }, [incomingPayload, clearIncomingPayload]);

  // Live Canvas preview update
  useEffect(() => {
    if (tab !== 'certificates' || !previewCanvasRef.current) return;
    renderCertificateToCanvas(previewCanvasRef.current, {
      schoolName: settings?.schoolName || 'معاونت پرورشی مدرسه',
      recipientName: recipientName || 'نام دانش‌آموز',
      classLabel,
      title,
      reason,
      rankLabel,
      date,
      deputyName: settings?.deputyName || 'معاون پرورشی',
      principalName: settings?.principalName || 'مدیریت آموزشگاه',
      theme,
    });
  }, [tab, settings, recipientName, classLabel, title, reason, rankLabel, date, theme]);

  const handleSelectStudent = (sid: string) => {
    setStudentId(sid);
    const st = students.find((s) => s.id === sid);
    if (st) {
      setRecipientName(st.fullName);
      setClassLabel(classMap.get(st.classId) || '');
    }
  };

  const openAwardEditor = (aw: AwardRecord) => {
    setEditingAwardId(aw.id); setRecipientName(aw.recipientName); setStudentId(aw.studentId || '');
    setClassLabel(aw.classLabel || ''); setTitle(aw.title); setRankLabel(aw.rankLabel || '');
    setReason(aw.reason); setDate(aw.date); setCategory(aw.category); setTheme(aw.certificateTheme);
    setTab('certificates');
    window.setTimeout(() => document.getElementById('award-editor')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };

  const handleSaveAndExportCertificate = async () => {
    if (!recipientName.trim()) {
      showToast('نام دریافت‌کننده لوح تقدیر را وارد کنید.', 'error');
      return;
    }

    const existingAward = editingAwardId ? awards.find((item) => item.id === editingAwardId) : undefined;
    const record: AwardRecord = {
      id: editingAwardId || generateId('awd'),
      title: title.trim() || 'تقدیرنامه پرورشی',
      recipientName: recipientName.trim(),
      studentId: studentId || undefined,
      classLabel: classLabel.trim() || undefined,
      reason: reason.trim(),
      date,
      category,
      rankLabel: rankLabel.trim() || undefined,
      certificateTheme: theme,
      createdAt: existingAward?.createdAt || new Date().toISOString(),
    };
    if (editingAwardId) await db.awards.update(editingAwardId, record);
    else await db.awards.put(record);
    setEditingAwardId(null);

    const blob = await exportCertificatePNG({
      schoolName: settings?.schoolName || 'معاونت پرورشی مدرسه',
      recipientName: record.recipientName,
      classLabel: record.classLabel,
      title: record.title,
      reason: record.reason,
      rankLabel: record.rankLabel,
      date: record.date,
      deputyName: settings?.deputyName || 'معاون پرورشی',
      principalName: settings?.principalName || 'مدیریت آموزشگاه',
      theme: record.certificateTheme,
    });

    await shareOrDownloadImage(blob, `certificate-${record.recipientName}.png`, record.title);
    showToast('لوح تقدیر در آرشیو ثبت شد و فایل باکیفیت A4 آن دانلود گردید!');
  };

  const handleRedownloadAward = async (aw: AwardRecord) => {
    const blob = await exportCertificatePNG({
      schoolName: settings?.schoolName || 'معاونت پرورشی مدرسه',
      recipientName: aw.recipientName,
      classLabel: aw.classLabel,
      title: aw.title,
      reason: aw.reason,
      rankLabel: aw.rankLabel,
      date: aw.date,
      deputyName: settings?.deputyName || 'معاون پرورشی',
      principalName: settings?.principalName || 'مدیریت آموزشگاه',
      theme: aw.certificateTheme,
    });
    await shareOrDownloadImage(blob, `certificate-${aw.recipientName}.png`, aw.title);
    showToast('تصویر لوح تقدیر مجدداً تولید و دانلود شد');
  };

  const openTemplateEditor = (tpl: (typeof templates)[number]) => {
    setEditingTemplateId(tpl.id); setTplTitle(tpl.title); setTplCat(tpl.category); setTplDesc(tpl.description);
    setTplSteps(tpl.steps.join('\n')); setTplModalOpen(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplTitle.trim()) return;
    const existing = editingTemplateId ? templates.find((item) => item.id === editingTemplateId) : undefined;
    const values = { title: tplTitle.trim(), category: tplCat, description: tplDesc.trim(), steps: tplSteps.split('\n').map((s) => s.trim()).filter(Boolean) };
    if (editingTemplateId) await db.templates.update(editingTemplateId, values);
    else await db.templates.put({ id: generateId('tpl'), ...values, estimatedDuration: 'متغیر', tags: ['قالب اختصاصی'], isCustom: true });
    setTplTitle(''); setTplDesc(''); setTplSteps(''); setEditingTemplateId(null); setTplModalOpen(false);
    showToast(editingTemplateId ? 'قالب اجرایی ویرایش شد.' : 'قالب اجرایی جدید به بانک ایده‌ها اضافه شد');
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('certificates')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'certificates'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Award className="w-4 h-4" />
            استودیو لوح تقدیر و برگزیدگان ({toPersianDigits(awards.length)})
          </button>
          <button
            onClick={() => setTab('templates')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'templates'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            بانک ایده‌ها و قالب‌های آماده ({toPersianDigits(templates.length)})
          </button>
        </div>

        {tab === 'templates' && (
          <button onClick={() => setTplModalOpen(true)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            افزودن قالب اختصاصی
          </button>
        )}
      </div>

      {/* TAB 1: CERTIFICATE STUDIO */}
      {tab === 'certificates' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Controls */}
            <div id="award-editor" className="lg:col-span-5 glass-card p-5 space-y-3.5">
              <h3 className="font-bold text-sm">طراحی و صدور فوری لوح تقدیر</h3>

              {students.length > 0 && (
                <div>
                  <label className="label-text">انتخاب سریع از بانک دانش‌آموزان</label>
                  <select
                    value={studentId}
                    onChange={(e) => handleSelectStudent(e.target.value)}
                    className="input-field"
                  >
                    <option value="">-- ورود دستی یا انتخاب دانش‌آموز --</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.fullName} ({classMap.get(st.classId) || 'بدون کلاس'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">نام دریافت‌کننده *</label>
                  <input
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="input-field"
                    placeholder="نام و نام خانوادگی"
                  />
                </div>
                <div>
                  <label className="label-text">کلاس / پایه</label>
                  <input
                    value={classLabel}
                    onChange={(e) => setClassLabel(e.target.value)}
                    className="input-field"
                    placeholder="مثلاً: نهم ۱"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">عنوان رویداد / مسابقه</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">رتبه / عنوان افتخار</label>
                  <input
                    value={rankLabel}
                    onChange={(e) => setRankLabel(e.target.value)}
                    className="input-field"
                    placeholder="رتبه اول / دانش‌آموز فعال"
                  />
                </div>
              </div>

              <JalaliDatePicker label="تاریخ صدور" value={date} onChange={setDate} />

              <div>
                <label className="label-text">متن تقدیرنامه</label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">قالب رنگی لوح</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'emerald', label: 'زمردی کلاسیک' },
                      { id: 'gold', label: 'طلایی رسمی' },
                      { id: 'navy', label: 'سرمه‌ای مدرن' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTheme(item.id)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                        theme === item.id
                          ? 'border-brand-600 bg-brand-50 dark:bg-brand-950/60 text-brand-800 dark:text-brand-200'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleSaveAndExportCertificate}
                className="btn-primary w-full"
              >
                <Download className="w-4 h-4" />
                {editingAwardId ? 'ذخیره اصلاحات و دانلود مجدد لوح' : 'ثبت در آرشیو و دانلود فایل چاپی PNG (کیفیت A4)'}
              </button>
            </div>

            {/* Live Preview */}
            <div className="lg:col-span-7 glass-card p-5 flex flex-col justify-center">
              <div className="text-xs font-bold text-slate-500 mb-3">
                پیش‌نمایش زنده لوح تقدیر (ابعاد استاندارد چاپ A4 افقی)
              </div>
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white shadow-inner">
                <canvas ref={previewCanvasRef} className="w-full h-auto block" />
              </div>
            </div>
          </div>

          {/* Awards History */}
          <div className="glass-card p-5">
            <h3 className="font-bold text-sm mb-3">آرشیو برگزیدگان و تقدیرنامه‌های صادرشده</h3>
            {awards.length === 0 ? (
              <p className="text-xs text-slate-400">هنوز تقدیرنامه‌ای صادر نشده است.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {awards.map((aw) => (
                  <div
                    key={aw.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{aw.recipientName}</div>
                      <div className="text-xs text-brand-700 dark:text-brand-400 mt-0.5 truncate">
                        {aw.rankLabel ? `${aw.rankLabel} — ` : ''}
                        {aw.title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {formatJalaliReadable(aw.date)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => openAwardEditor(aw)} className="p-1.5 rounded-lg hover:bg-brand-100 text-brand-700" title="ویرایش تقدیرنامه"><Pencil className="w-4 h-4" /></button>
                      <button
                        onClick={() => handleRedownloadAward(aw)}
                        className="p-1.5 rounded-lg hover:bg-brand-100 text-brand-700"
                        title="دانلود مجدد تصویر لوح"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => { if (window.confirm('این تقدیرنامه از آرشیو حذف شود؟')) db.awards.delete(aw.id); }}
                        className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-500"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: IDEA BANK & REUSABLE TEMPLATES */}
      {tab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <div key={tpl.id} className="glass-card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-brand-700 dark:text-brand-400">
                    <Sparkles className="w-4 h-4" />
                    <span className="text-[11px] font-bold">{tpl.estimatedDuration}</span>
                  </div>
                  {tpl.isCustom && (
                    <div className="flex items-center gap-1">
                    <button onClick={() => openTemplateEditor(tpl)} className="text-brand-700 hover:bg-brand-50 p-1 rounded-lg" title="ویرایش قالب"><Pencil className="w-3.5 h-3.5" /></button>
                    <button
                      onClick={() => { if (window.confirm('این قالب اختصاصی حذف شود؟')) db.templates.delete(tpl.id); }}
                      className="text-rose-500 hover:bg-rose-50 p-1 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    </div>
                  )}
                </div>
                <h3 className="font-bold text-base mt-2">{tpl.title}</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{tpl.description}</p>

                <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {tpl.steps.slice(0, 4).map((step, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="text-brand-600 font-bold">•</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() =>
                  onNavigate({
                    moduleId: 'activities',
                    action: 'new',
                    prefill: {
                      title: tpl.title,
                      category: tpl.category,
                      description: tpl.description,
                      steps: tpl.steps,
                    },
                  })
                }
                className="btn-primary text-xs w-full"
              >
                اجرای این قالب (تبدیل به فعالیت)
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Custom Template Modal */}
      <Modal
        open={tplModalOpen}
        onClose={() => { setTplModalOpen(false); setEditingTemplateId(null); }}
        title={editingTemplateId ? 'ویرایش قالب اجرایی' : 'ثبت قالب اجرایی جدید'}
      >
        <form onSubmit={handleSaveTemplate} className="space-y-4">
          <div>
            <label className="label-text">عنوان قالب برنامه *</label>
            <input
              required
              value={tplTitle}
              onChange={(e) => setTplTitle(e.target.value)}
              className="input-field"
              placeholder="مثلاً: جشنواره غذای سالم یا هفته مشاغل"
            />
          </div>
          <div>
            <label className="label-text">توضیح کوتاه</label>
            <input
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">مراحل آماده چک‌لیست (هر خط یک مرحله)</label>
            <textarea
              rows={5}
              required
              value={tplSteps}
              onChange={(e) => setTplSteps(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTplModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              {editingTemplateId ? 'ذخیره تغییرات' : 'ذخیره قالب'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Archive,
  Download,
  FileText,
  Image as ImageIcon,
  Plus,
  Pencil,
  Printer,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import { db } from '../../core/db/database';
import { EDUCATIONAL_DOMAINS } from '../../core/data/parvareshCatalog';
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
import type { ArchiveDocument, BudgetTransaction } from '../../core/types';
import type { ModuleProps } from '../../core/types/module';

async function compressImageIfNeeded(file: File): Promise<{ dataUrl: string; sizeBytes: number; mimeType: string }> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('خطا در خواندن فایل'));
      reader.readAsDataURL(file);
    });
    return { dataUrl, sizeBytes: file.size, mimeType: file.type || 'application/octet-stream' };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = () => {
      img.onload = () => {
        const maxDim = 1280;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        resolve({ dataUrl, sizeBytes: approxBytes, mimeType: 'image/jpeg' });
      };
      img.onerror = () => reject(new Error('خطا در پردازش تصویر'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('خطا در خواندن تصویر'));
    reader.readAsDataURL(file);
  });
}

export const FinanceAndArchiveModule: React.FC<ModuleProps> = () => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const budget = useLiveQuery(() => db.budget.orderBy('date').reverse().toArray()) ?? [];
  const docs = useLiveQuery(() => db.archiveDocs.orderBy('createdAt').reverse().toArray()) ?? [];
  const activities = useLiveQuery(() => db.activities.toArray()) ?? [];
  const tournaments = useLiveQuery(() => db.tournaments.toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];
  const camps = useLiveQuery(() => db.camps.toArray()) ?? [];
  const prayers = useLiveQuery(() => db.prayerRecords.toArray()) ?? [];
  const awards = useLiveQuery(() => db.awards.toArray()) ?? [];
  const priorities = useLiveQuery(() => db.ministryPriorities.toArray()) ?? [];

  const [tab, setTab] = useState<'budget' | 'archive' | 'report'>('budget');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<BudgetTransaction | null>(null);
  const [editingDoc, setEditingDoc] = useState<ArchiveDocument | null>(null);
  const [docEditTitle, setDocEditTitle] = useState('');
  const [docEditCategory, setDocEditCategory] = useState<ArchiveDocument['category']>('photo');
  const [docEditDate, setDocEditDate] = useState(getTodayJalaliString());

  // Budget form
  const [txTitle, setTxTitle] = useState('');
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(getTodayJalaliString());
  const [txCategory, setTxCategory] = useState('جوایز و هدایا');

  // Archive upload state
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<ArchiveDocument['category']>('photo');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const totals = useMemo(() => {
    const income = budget.filter((b) => b.type === 'income').reduce((a, b) => a + b.amount, 0);
    const expense = budget.filter((b) => b.type === 'expense').reduce((a, b) => a + b.amount, 0);
    return { income, expense, balance: income - expense };
  }, [budget]);

  const openTxEditor = (tx: BudgetTransaction) => {
    setEditingTx(tx); setTxTitle(tx.title); setTxType(tx.type); setTxAmount(String(tx.amount));
    setTxDate(tx.date); setTxCategory(tx.category); setTxModalOpen(true);
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txTitle.trim() || !Number(txAmount)) return;
    const values = { title: txTitle.trim(), type: txType, amount: Math.abs(Number(txAmount)), date: txDate, category: txCategory.trim() || 'عمومی' };
    if (editingTx) await db.budget.update(editingTx.id, values);
    else await db.budget.put({ id: generateId('bdg'), ...values, createdAt: new Date().toISOString() });
    setTxTitle(''); setTxAmount(''); setEditingTx(null); setTxModalOpen(false);
    showToast(editingTx ? 'تراکنش مالی ویرایش شد.' : 'تراکنش مالی ثبت شد');
  };

  const openDocEditor = (doc: ArchiveDocument) => {
    setEditingDoc(doc); setDocEditTitle(doc.title); setDocEditCategory(doc.category); setDocEditDate(doc.date);
  };
  const saveDocDetails = async (e: React.FormEvent) => {
    e.preventDefault(); if (!editingDoc || !docEditTitle.trim()) return;
    await db.archiveDocs.update(editingDoc.id, { title: docEditTitle.trim(), category: docEditCategory, date: docEditDate });
    setEditingDoc(null); showToast('مشخصات سند ویرایش شد؛ فایل اصلی حفظ شد.');
  };

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      showToast('حداکثر حجم هر فایل جهت حفظ سرعت آفلاین ۸ مگابایت است.', 'error');
      e.target.value = '';
      return;
    }
    try {
      const processed = await compressImageIfNeeded(file);
      await db.archiveDocs.put({
        id: generateId('doc'),
        title: docTitle.trim() || file.name,
        fileName: file.name,
        mimeType: processed.mimeType,
        sizeBytes: processed.sizeBytes,
        dataUrl: processed.dataUrl,
        category: file.type.startsWith('image/') ? 'photo' : docCategory,
        date: getTodayJalaliString(),
        createdAt: new Date().toISOString(),
      });
      setDocTitle('');
      showToast('فایل با موفقیت در آرشیو آفلاین ذخیره شد');
    } catch {
      showToast('خطا در ذخیره‌سازی فایل', 'error');
    }
    e.target.value = '';
  };

  const domainStats = useMemo(() => {
    return EDUCATIONAL_DOMAINS.map((domain) => ({
      domain,
      count: activities.filter((a) => a.primaryDomain === domain).length,
      done: activities.filter((a) => a.primaryDomain === domain && a.status === 'done').length,
    }));
  }, [activities]);

  const prioCompleted = priorities.filter((p) => p.status === 'completed').length;

  const printComprehensiveReport = () => {
    const doneActs = activities.filter((a) => a.status === 'done').length;
    const avgPrayer =
      prayers.length > 0
        ? Math.round(prayers.reduce((s, p) => s + p.attendeeCount, 0) / prayers.length)
        : 0;

    const actRows = activities
      .slice(0, 20)
      .map(
        (a, i) =>
          `<tr><td>${toPersianDigits(i + 1)}</td><td>${a.title}</td><td>${formatJalaliReadable(a.date)}</td><td>${a.status === 'done' ? 'اجرا شده' : 'در جریان'}</td></tr>`
      )
      .join('');

    openPrintableReport({
      title: 'گزارش جامع عملکرد معاونت پرورشی',
      schoolName: settings?.schoolName || 'معاونت پرورشی مدرسه',
      subtitle: `سال تحصیلی ${settings?.academicYear || '۱۴۰۵-۱۴۰۶'} — تهیه شده توسط ${settings?.deputyName || 'معاون پرورشی'}`,
      bodyHtml: `
        <div class="kpi-grid">
          <div class="kpi"><div class="v">${toPersianDigits(doneActs)} / ${toPersianDigits(activities.length)}</div><div class="l">فعالیت‌های اجراشده</div></div>
          <div class="kpi"><div class="v">${toPersianDigits(tournaments.length)}</div><div class="l">مسابقات برگزارشده</div></div>
          <div class="kpi"><div class="v">${toPersianDigits(camps.length)}</div><div class="l">اردوها و بازدیدها</div></div>
          <div class="kpi"><div class="v">${toPersianDigits(awards.length)}</div><div class="l">تقدیرنامه‌های صادره</div></div>
        </div>
        <h3>خلاصه شاخص‌های کلیدی</h3>
        <table>
          <tbody>
            <tr><th>تعداد کل دانش‌آموزان ثبت‌شده در سامانه</th><td>${toPersianDigits(students.length)} نفر</td></tr>
            <tr><th>میانگین شرکت‌کنندگان نماز جماعت</th><td>${toPersianDigits(avgPrayer)} نفر (در ${toPersianDigits(prayers.length)} نوبت ثبت‌شده)</td></tr>
            <tr><th>مجموع اعتبارات و درآمدها</th><td>${formatCurrencyToman(totals.income)}</td></tr>
            <tr><th>مجموع هزینه‌های برنامه‌ها</th><td>${formatCurrencyToman(totals.expense)}</td></tr>
            <tr><th>تراز فعلی بودجه</th><td><strong>${formatCurrencyToman(totals.balance)}</strong></td></tr>
            <tr><th>مستندات و تصاویر آرشیوشده</th><td>${toPersianDigits(docs.length)} فایل</td></tr>
          </tbody>
        </table>
        <h3>تفکیک فعالیت‌ها بر اساس ۶ ساحت سند تحول بنیادین</h3>
        <table>
          <thead><tr><th>ساحت تربیتی</th><th>تعداد برنامه‌ریزی‌شده</th><th>اجرا شده</th></tr></thead>
          <tbody>${domainStats.map((d) => `<tr><td>${d.domain}</td><td>${toPersianDigits(d.count)}</td><td>${toPersianDigits(d.done)}</td></tr>`).join('')}</tbody>
        </table>
        <p><strong>تحقق شاخص‌های اولویت پرورشی:</strong> ${toPersianDigits(prioCompleted)} از ${toPersianDigits(priorities.length)} شاخص (${toPersianDigits(priorities.length ? Math.round((prioCompleted / priorities.length) * 100) : 0)}٪)</p>
        <h3>فهرست اهم فعالیت‌های ثبت‌شده</h3>
        <table>
          <thead><tr><th>ردیف</th><th>عنوان فعالیت</th><th>تاریخ</th><th>وضعیت</th></tr></thead>
          <tbody>${actRows || '<tr><td colspan="4">موردی ثبت نشده است</td></tr>'}</tbody>
        </table>
      `,
    });
  };

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTab('budget')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'budget'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Wallet className="w-4 h-4" />
            بودجه و هزینه‌ها
          </button>
          <button
            onClick={() => setTab('archive')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'archive'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Archive className="w-4 h-4" />
            آرشیو مستندات و تصاویر ({toPersianDigits(docs.length)})
          </button>
          <button
            onClick={() => setTab('report')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
              tab === 'report'
                ? 'bg-brand-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileText className="w-4 h-4" />
            گزارش عملکرد جامع
          </button>
        </div>

        {tab === 'budget' && (
          <button onClick={() => setTxModalOpen(true)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            ثبت درآمد / هزینه
          </button>
        )}
        {tab === 'report' && (
          <button onClick={printComprehensiveReport} className="btn-primary text-xs">
            <Printer className="w-4 h-4" />
            چاپ / ذخیره PDF گزارش عملکرد
          </button>
        )}
      </div>

      {/* TAB 1: BUDGET */}
      {tab === 'budget' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-card p-4">
              <div className="text-xs text-slate-500">مجموع اعتبار و درآمدها</div>
              <div className="text-xl font-black text-emerald-600 mt-1">
                {formatCurrencyToman(totals.income)}
              </div>
            </div>
            <div className="glass-card p-4">
              <div className="text-xs text-slate-500">مجموع هزینه‌های اجرا</div>
              <div className="text-xl font-black text-rose-600 mt-1">
                {formatCurrencyToman(totals.expense)}
              </div>
            </div>
            <div className="glass-card p-4">
              <div className="text-xs text-slate-500">تراز باقیمانده بودجه</div>
              <div
                className={`text-xl font-black mt-1 ${
                  totals.balance >= 0 ? 'text-brand-700 dark:text-brand-400' : 'text-rose-600'
                }`}
              >
                {formatCurrencyToman(totals.balance)}
              </div>
            </div>
          </div>

          <div className="glass-card overflow-x-auto">
            {budget.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                تراکنش مالی ثبت نشده است.
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-3 px-4 text-right">شرح</th>
                    <th className="py-3 px-4 text-right">دسته</th>
                    <th className="py-3 px-4 text-right">تاریخ</th>
                    <th className="py-3 px-4 text-right">مبلغ</th>
                    <th className="py-3 px-4 text-left">حذف</th>
                  </tr>
                </thead>
                <tbody>
                  {budget.map((tx) => (
                    <tr key={tx.id} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-3 px-4 font-bold">{tx.title}</td>
                      <td className="py-3 px-4">{tx.category}</td>
                      <td className="py-3 px-4">{formatJalaliReadable(tx.date)}</td>
                      <td
                        className={`py-3 px-4 font-black ${
                          tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {tx.type === 'income' ? '+ ' : '- '}
                        {formatCurrencyToman(tx.amount)}
                      </td>
                      <td className="py-3 px-4 text-left">
                        <button onClick={() => openTxEditor(tx)} className="p-1.5 rounded-lg hover:bg-brand-50 text-brand-700" title="ویرایش"><Pencil className="w-4 h-4" /></button>
                        <button
                          onClick={() => { if (window.confirm('این تراکنش حذف شود؟')) db.budget.delete(tx.id); }}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: OFFLINE ARCHIVE */}
      {tab === 'archive' && (
        <div className="space-y-4">
          <div className="glass-card p-5 flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="label-text">عنوان مستند یا تصویر</label>
              <input
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="input-field"
                placeholder="مثلاً: تصویر مراسم هفته کتاب یا بخشنامه اردو"
              />
            </div>
            <div>
              <label className="label-text">دسته فایل</label>
              <select
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value as ArchiveDocument['category'])}
                className="input-field"
              >
                <option value="photo">تصویر رویداد</option>
                <option value="letter">بخشنامه / نامه</option>
                <option value="report">گزارش</option>
                <option value="poster">پوستر</option>
                <option value="other">سایر</option>
              </select>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleUploadDoc}
              className="hidden"
            />
            <button onClick={() => fileInputRef.current?.click()} className="btn-primary text-xs">
              <Upload className="w-4 h-4" />
              افزودن فایل به آرشیو آفلاین
            </button>
          </div>

          {docs.length === 0 ? (
            <div className="glass-card p-10 text-center text-sm text-slate-400">
              تصاویر برنامه‌ها، بخشنامه‌ها و مستندات را اینجا ذخیره کنید تا همیشه آفلاین و همراه فایل پشتیبان شما باشند.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {docs.map((doc) => (
                <div key={doc.id} className="glass-card overflow-hidden flex flex-col">
                  {doc.mimeType.startsWith('image/') ? (
                    <div className="h-44 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <img
                        src={doc.dataUrl}
                        alt={doc.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="h-44 bg-slate-50 dark:bg-slate-800/70 flex flex-col items-center justify-center text-slate-400">
                      <FileText className="w-10 h-10 mb-2" />
                      <span className="text-xs">{doc.fileName}</span>
                    </div>
                  )}
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{doc.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatJalaliReadable(doc.date)} • {toPersianDigits(Math.round(doc.sizeBytes / 1024))} کیلوبایت
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={doc.dataUrl}
                        download={doc.fileName}
                        className="p-1.5 rounded-lg hover:bg-brand-50 text-brand-700"
                        title="دانلود"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                      <button onClick={() => openDocEditor(doc)} className="p-1.5 rounded-lg hover:bg-brand-50 text-brand-700" title="ویرایش مشخصات"><Pencil className="w-4 h-4" /></button>
                      <button
                        onClick={() => { if (window.confirm('این سند از آرشیو حذف شود؟')) db.archiveDocs.delete(doc.id); }}
                        className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PERFORMANCE REPORT */}
      {tab === 'report' && (
        <div className="glass-card p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="font-black text-lg">کارنامه عملکرد معاونت پرورشی</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {settings?.schoolName} — سال تحصیلی {settings?.academicYear}
              </p>
            </div>
            <button onClick={printComprehensiveReport} className="btn-primary text-xs">
              <Printer className="w-4 h-4" />
              خروجی چاپی و PDF
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-brand-50 dark:bg-brand-950/40 text-center">
              <div className="text-2xl font-black text-brand-700 dark:text-brand-300">
                {toPersianDigits(activities.filter((a) => a.status === 'done').length)} /{' '}
                {toPersianDigits(activities.length)}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">فعالیت‌های تکمیل‌شده</div>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-center">
              <div className="text-2xl font-black text-amber-700 dark:text-amber-300">
                {toPersianDigits(tournaments.length)}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">مسابقات برگزارشده</div>
            </div>
            <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 text-center">
              <div className="text-2xl font-black text-sky-700 dark:text-sky-300">
                {toPersianDigits(camps.length)}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">اردو و بازدید</div>
            </div>
            <div className="p-4 rounded-2xl bg-violet-50 dark:bg-violet-950/40 text-center">
              <div className="text-2xl font-black text-violet-700 dark:text-violet-300">
                {toPersianDigits(awards.length)}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">لوح تقدیر صادرشده</div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-500">نرخ تحقق برنامه‌های ثبت‌شده</h4>
            {(() => {
              const rate =
                activities.length > 0
                  ? Math.round(
                      (activities.filter((a) => a.status === 'done').length / activities.length) * 100
                    )
                  : 0;
              return (
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1.5">
                      <span>درصد اجرای فعالیت‌های پرورشی</span>
                      <span>{toPersianDigits(rate)}٪</span>
                    </div>
                    <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-l from-brand-600 to-emerald-500 rounded-full transition-all"
                        style={{ width: `${rate}%` }}
                      />
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-bold text-slate-500 mb-3">
                      توزیع فعالیت‌ها در ۶ ساحت سند تحول بنیادین (تحقق شاخص‌های وزارتی: {toPersianDigits(prioCompleted)}/{toPersianDigits(priorities.length)})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {domainStats.map((d) => (
                        <div key={d.domain} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs">
                          <span className="font-semibold truncate">{d.domain}</span>
                          <span className="font-black text-brand-700 dark:text-brand-400 shrink-0 mr-2">
                            {toPersianDigits(d.count)} مورد
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      <Modal open={Boolean(editingDoc)} onClose={() => setEditingDoc(null)} title="ویرایش مشخصات سند آرشیو">
        <form onSubmit={saveDocDetails} className="space-y-4">
          <div><label className="label-text">عنوان سند</label><input required className="input-field" value={docEditTitle} onChange={(e) => setDocEditTitle(e.target.value)} /></div>
          <div><label className="label-text">دسته‌بندی</label><select className="input-field" value={docEditCategory} onChange={(e) => setDocEditCategory(e.target.value as ArchiveDocument['category'])}><option value="photo">تصویر رویداد</option><option value="letter">بخشنامه / نامه</option><option value="report">گزارش</option><option value="poster">پوستر</option><option value="other">سایر</option></select></div>
          <JalaliDatePicker label="تاریخ سند" value={docEditDate} onChange={setDocEditDate} required />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingDoc(null)} className="btn-secondary">انصراف</button><button type="submit" className="btn-primary">ذخیره تغییرات</button></div>
        </form>
      </Modal>

      {/* Add Transaction Modal */}
      <Modal open={txModalOpen} onClose={() => { setTxModalOpen(false); setEditingTx(null); }} title={editingTx ? 'ویرایش تراکنش بودجه' : 'ثبت تراکنش بودجه پرورشی'}>
        <form onSubmit={handleSaveTx} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTxType('expense')}
              className={`py-2.5 rounded-xl text-xs font-bold border ${
                txType === 'expense'
                  ? 'bg-rose-50 border-rose-400 text-rose-700'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              هزینه برنامه
            </button>
            <button
              type="button"
              onClick={() => setTxType('income')}
              className={`py-2.5 rounded-xl text-xs font-bold border ${
                txType === 'income'
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              اعتبار / درآمد
            </button>
          </div>

          <div>
            <label className="label-text">شرح تراکنش *</label>
            <input
              required
              value={txTitle}
              onChange={(e) => setTxTitle(e.target.value)}
              className="input-field"
              placeholder="مثلاً: خرید جوایز مسابقات ورزشی"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">مبلغ (تومان) *</label>
              <input
                type="number"
                min={1}
                required
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">دسته‌بندی</label>
              <input
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <JalaliDatePicker label="تاریخ" value={txDate} onChange={setTxDate} required />

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTxModalOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              {editingTx ? 'ذخیره تغییرات' : 'ثبت تراکنش'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

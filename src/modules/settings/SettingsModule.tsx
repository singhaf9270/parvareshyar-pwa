import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FolderOpen,
  HardDrive,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { db, getOrCreateSettings, requestPersistentStorage } from '../../core/db/database';
import { clearAllUserData, loadDemoData } from '../../core/db/seedData';
import {
  exportBackupToDownload,
  restoreFromBackupPayload,
  restorePreRestoreSafetySnapshot,
  validateBackupFile,
  type BackupValidationResult,
} from '../../core/storage/backupEngine';
import {
  clearSavedFolderHandle,
  getSavedFolderHandle,
  isFileSystemAccessSupported,
  selectLocalBackupFolder,
  syncBackupToLocalFolder,
} from '../../core/storage/localFolderSync';
import { toPersianDigits } from '../../core/jalali/jalali';
import { useToast } from '../../core/hooks/useToast';
import { Modal } from '../../shared/components/Modal';
import type { ModuleProps } from '../../core/types/module';

export const SettingsModule: React.FC<ModuleProps> = () => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));

  const [schoolName, setSchoolName] = useState('');
  const [deputyName, setDeputyName] = useState('');
  const [principalName, setPrincipalName] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [schoolType, setSchoolType] = useState('');

  const [storageInfo, setStorageInfo] = useState({
    supported: false,
    persisted: false,
    usageMB: 0,
    quotaMB: 0,
  });
  const [folderName, setFolderName] = useState<string | null>(null);
  const [fsSupported] = useState(() => isFileSystemAccessSupported());

  const [pendingRestore, setPendingRestore] = useState<BackupValidationResult | null>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (settings) {
      setSchoolName(settings.schoolName);
      setDeputyName(settings.deputyName);
      setPrincipalName(settings.principalName);
      setAcademicYear(settings.academicYear);
      setSchoolType(settings.schoolType);
    }
  }, [settings]);

  useEffect(() => {
    requestPersistentStorage().then(setStorageInfo);
    getSavedFolderHandle().then((h) => setFolderName(h?.name ?? null));
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const current = await getOrCreateSettings();
    await db.settings.put({
      ...current,
      schoolName: schoolName.trim() || current.schoolName,
      deputyName: deputyName.trim() || current.deputyName,
      principalName: principalName.trim() || current.principalName,
      academicYear: academicYear.trim() || current.academicYear,
      schoolType: schoolType.trim() || current.schoolType,
    });
    showToast('مشخصات مدرسه ذخیره شد (در پوسترها، لوح‌های تقدیر و گزارش‌ها اعمال می‌شود)');
  };

  const handleSelectFolder = async () => {
    try {
      const res = await selectLocalBackupFolder();
      setFolderName(res.name);
      showToast(`پوشه «${res.name}» با موفقیت متصل شد. اکنون می‌توانید پشتیبان محلی بنویسید.`);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        showToast(err instanceof Error ? err.message : 'خطا در انتخاب پوشه', 'error');
      }
    }
  };

  const handleSyncToFolder = async () => {
    try {
      const res = await syncBackupToLocalFolder(true);
      showToast(`پشتیبان با موفقیت در پوشه «${res.folderName}» ذخیره شد (${res.fileName})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در نوشتن فایل در پوشه', 'error');
    }
  };

  const handleDisconnectFolder = async () => {
    await clearSavedFolderHandle();
    setFolderName(null);
    showToast('اتصال پوشه پشتیبان محلی قطع شد');
  };

  const handleDownloadBackup = async () => {
    const res = await exportBackupToDownload();
    showToast(`فایل پشتیبان کامل (${res.fileName} - ${toPersianDigits(res.sizeKB)} کیلوبایت) ذخیره شد`);
  };

  const handlePickRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const validation = await validateBackupFile(text);
    setPendingRestore(validation);
    e.target.value = '';
  };

  const confirmRestore = async () => {
    if (!pendingRestore?.payload) return;
    await restoreFromBackupPayload(pendingRestore.payload, true);
    setPendingRestore(null);
    showToast('اطلاعات با موفقیت از فایل پشتیبان بازیابی شد! (نسخه قبلی جهت اطمینان ذخیره شده است)');
  };

  const handleUndoLastRestore = async () => {
    const ok = await restorePreRestoreSafetySnapshot();
    if (ok) showToast('وضعیت پیش از آخرین بازیابی با موفقیت برگردانده شد');
    else showToast('نسخه ایمن پیش از بازیابی موجود نیست', 'info');
  };

  return (
    <div className="space-y-6">
      {/* School Profile */}
      <form onSubmit={saveProfile} className="glass-card p-5 space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="font-bold text-base">مشخصات مدرسه و معاونت پرورشی</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            این اطلاعات در سربرگ گزارش‌های چاپی، پوستر مسابقات و امضای لوح‌های تقدیر درج می‌شود.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="label-text">نام آموزشگاه</label>
            <input
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">نام معاون پرورشی</label>
            <input
              value={deputyName}
              onChange={(e) => setDeputyName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">نام مدیر آموزشگاه</label>
            <input
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">سال تحصیلی</label>
            <input
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">مقطع تحصیلی</label>
            <input
              value={schoolType}
              onChange={(e) => setSchoolType(e.target.value)}
              className="input-field"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn-primary text-xs">
            ذخیره مشخصات مدرسه
          </button>
        </div>
      </form>

      {/* Offline Storage & Independence Center */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Layer 1 & 2: Persistent IndexedDB + Local Folder Sync */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-700">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">حفاظت آفلاین و پوشه اختصاصی روی سیستم</h3>
              <p className="text-xs text-slate-500">محافظت از اطلاعات در برابر پاک شدن کش مرورگر</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500">حافظه دائمی مرورگر</div>
              <div className="font-bold mt-1 flex items-center gap-1.5">
                {storageInfo.persisted ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700 dark:text-emerald-400">محافظت‌شده (Persistent)</span>
                  </>
                ) : (
                  <span className="text-amber-600">عادی (پشتیبان‌گیری توصیه می‌شود)</span>
                )}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500">فضای مصرف‌شده آفلاین</div>
              <div className="font-bold mt-1">
                {toPersianDigits(storageInfo.usageMB)} مگابایت از {toPersianDigits(storageInfo.quotaMB)} مگابایت
              </div>
            </div>
          </div>

          {/* File System Access API section */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">ذخیره‌سازی مستقیم در پوشه دلخواه (دسکتاپ)</span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  fsSupported
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {fsSupported ? 'پشتیبانی می‌شود' : 'غیرفعال در این مرورگر'}
              </span>
            </div>

            {fsSupported ? (
              <>
                <p className="text-xs text-slate-500 leading-relaxed">
                  در مرورگرهای کروم، اج و بریو دسکتاپ می‌توانید یک پوشه ثابت روی کامپیوتر (مثلاً داخل Documents یا درایو دیگر) انتخاب کنید تا فایل پشتیبان مستقیم خارج از حافظه مرورگر ذخیره شود.
                </p>
                {folderName ? (
                  <div className="p-3 rounded-xl bg-brand-50 dark:bg-brand-950/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-brand-800 dark:text-brand-200">
                      پوشه متصل: {folderName}
                    </span>
                    <div className="flex gap-1.5">
                      <button onClick={handleSyncToFolder} className="btn-primary !py-1.5 !px-3 text-xs">
                        <RefreshCw className="w-3.5 h-3.5" />
                        ذخیره فوری در پوشه
                      </button>
                      <button onClick={handleDisconnectFolder} className="btn-danger !py-1.5 !px-2.5 text-xs">
                        قطع
                      </button>
                    </div>
                  </div>
                ) : (
                  <button onClick={handleSelectFolder} className="btn-secondary text-xs w-full">
                    <FolderOpen className="w-4 h-4" />
                    انتخاب پوشه پشتیبان روی سیستم
                  </button>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                مرورگر فعلی شما (مانند Safari، Firefox یا مرورگرهای موبایل) به دلیل محدودیت‌های امنیتی وب اجازه نوشتن خودکار مستقیم در پوشه‌های سیستم‌عامل را نمی‌دهد. برای حفظ کامل اطلاعات از بخش «فایل پشتیبان قابل انتقال» استفاده کنید.
              </p>
            )}
          </div>
        </div>

        {/* Layer 3: Portable Backup & Verified Restore */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">پشتیبان‌گیری کامل و بازیابی امن (SHA-256)</h3>
              <p className="text-xs text-slate-500">
                انتقال امن بین گوشی و کامپیوتر با بررسی سلامت فایل و جلوگیری از بازنویسی ناخواسته
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs space-y-1">
            <div>
              آخرین پشتیبان‌گیری:{' '}
              <strong>
                {settings?.lastBackupAt
                  ? new Date(settings.lastBackupAt).toLocaleString('fa-IR')
                  : 'هنوز انجام نشده'}
              </strong>
            </div>
            <div className="text-slate-500">
              شامل: تنظیمات، بانک و ویرایش‌های مناسبت‌ها، دانش‌آموزان، فعالیت‌ها، مسابقات، اردوها، نماز، تقدیرنامه‌ها، بودجه و آرشیو فایل‌ها.
            </div>
          </div>

          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handlePickRestoreFile}
            className="hidden"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button onClick={handleDownloadBackup} className="btn-primary text-xs">
              <Download className="w-4 h-4" />
              تهیه فایل پشتیبان کامل
            </button>
            <button
              onClick={() => restoreInputRef.current?.click()}
              className="btn-secondary text-xs"
            >
              <Upload className="w-4 h-4" />
              بازیابی از فایل پشتیبان
            </button>
          </div>

          <button
            onClick={handleUndoLastRestore}
            className="w-full btn-secondary text-xs !justify-start"
          >
            <RotateCcw className="w-4 h-4 text-amber-600" />
            بازگشت به نسخه ایمن پیش از آخرین بازیابی (Undo Restore)
          </button>
        </div>
      </div>

      {/* Demo Data & Reset Controls */}
      <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-sm">مدیریت داده‌های نمونه و پاکسازی دفتر</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            برای تست امکانات می‌توانید داده‌های نمونه را بارگذاری کنید یا دفتر را برای ورود اطلاعات واقعی کاملاً پاکسازی نمایید.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={async () => {
              await loadDemoData();
              showToast('داده‌های نمونه بارگذاری شدند');
            }}
            className="btn-secondary text-xs"
          >
            <Sparkles className="w-4 h-4 text-brand-600" />
            بارگذاری داده‌های نمونه
          </button>
          <button
            onClick={async () => {
              if (
                !window.confirm(
                  'آیا مطمئن هستید؟ تمام دانش‌آموزان، فعالیت‌ها، مسابقات و بودجه پاک می‌شوند (پیشنهاد می‌شود ابتدا پشتیبان بگیرید).'
                )
              ) {
                return;
              }
              await clearAllUserData();
              showToast('تمام داده‌های کاربری پاکسازی شد. دفتر آماده اطلاعات جدید شماست.');
            }}
            className="btn-danger text-xs"
          >
            <Trash2 className="w-4 h-4" />
            پاکسازی کامل داده‌ها
          </button>
        </div>
      </div>

      {/* Pre-Restore Integrity Validation Modal */}
      <Modal
        open={Boolean(pendingRestore)}
        onClose={() => setPendingRestore(null)}
        title="بررسی سلامت فایل پشتیبان پیش از بازیابی"
      >
        {pendingRestore && (
          <div className="space-y-4 text-xs">
            {!pendingRestore.valid ? (
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <div>{pendingRestore.error}</div>
              </div>
            ) : (
              <>
                <div
                  className={`p-3.5 rounded-2xl flex items-center gap-2.5 font-bold ${
                    pendingRestore.checksumMatched
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  {pendingRestore.checksumMatched ? (
                    <>
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <span>امضای دیجیتال SHA-256 فایل کاملاً سالم و بدون دستکاری است.</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-5 h-5 shrink-0" />
                      <span>هشدار: فایل پس از تولید تغییر کرده است، اما ساختار آن خوانا می‌باشد.</span>
                    </>
                  )}
                </div>

                {pendingRestore.payload && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                      دانش‌آموز: <strong>{toPersianDigits(pendingRestore.payload.counts.students ?? 0)}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                      فعالیت: <strong>{toPersianDigits(pendingRestore.payload.counts.activities ?? 0)}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                      مسابقه: <strong>{toPersianDigits(pendingRestore.payload.counts.tournaments ?? 0)}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                      اردو: <strong>{toPersianDigits(pendingRestore.payload.counts.camps ?? 0)}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                      تقدیرنامه: <strong>{toPersianDigits(pendingRestore.payload.counts.awards ?? 0)}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                      مستندات: <strong>{toPersianDigits(pendingRestore.payload.counts.archiveDocs ?? 0)}</strong>
                    </div>
                  </div>
                )}

                <p className="text-slate-500 leading-relaxed">
                  پیش از جایگزینی، یک نسخه ایمن از داده‌های فعلی شما به‌صورت خودکار ذخیره می‌شود تا در صورت نیاز قابل بازگشت باشد.
                </p>

                <div className="flex justify-end gap-2">
                  <button onClick={() => setPendingRestore(null)} className="btn-secondary">
                    انصراف
                  </button>
                  <button onClick={confirmRestore} className="btn-primary">
                    تأیید و بازیابی کامل
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FolderOpen,
  HardDrive,
  History,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { db, getOrCreateSettings, requestPersistentStorage } from '../../core/db/database';
import { clearAllUserData, loadDemoData } from '../../core/db/seedData';
import {
  exportBackupToDownload,
  getRollingSnapshots,
  restoreFromBackupPayload,
  restorePreRestoreSafetySnapshot,
  saveRollingSnapshot,
  shareOrDownloadBackup,
  validateBackupFile,
  type BackupValidationResult,
  type SnapshotSummary,
} from '../../core/storage/backupEngine';
import {
  clearSavedFolderHandle,
  getSavedFolderHandle,
  isFileSystemAccessSupported,
  selectLocalBackupFolder,
  syncBackupToLocalFolder,
} from '../../core/storage/localFolderSync';
import { subscribeAutoSync, type AutoSyncStatus } from '../../core/storage/autoSyncWatcher';
import { useAppUpdateContext } from '../../core/hooks/AppUpdateContext';
import { LOCAL_VERSION_MANIFEST } from '../../core/version';
import { toPersianDigits } from '../../core/jalali/jalali';
import { useToast } from '../../core/hooks/useToast';
import { Modal } from '../../shared/components/Modal';
import type { ModuleProps } from '../../core/types/module';

export const SettingsModule: React.FC<ModuleProps> = () => {
  const { showToast } = useToast();
  const updater = useAppUpdateContext();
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
  const [autoSyncStatus, setAutoSyncStatus] = useState<AutoSyncStatus>('idle');
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([]);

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
    getRollingSnapshots().then(setSnapshots);
    return subscribeAutoSync((status) => setAutoSyncStatus(status));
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
      const current = await getOrCreateSettings();
      await db.settings.put({ ...current, autoSyncOnChange: true });
      await syncBackupToLocalFolder(true);
      showToast(`پوشه «${res.name}» متصل شد و همگام‌سازی خودکار فعال گردید.`);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        showToast(err instanceof Error ? err.message : 'خطا در انتخاب پوشه', 'error');
      }
    }
  };

  const handleToggleAutoSync = async (enabled: boolean) => {
    const current = await getOrCreateSettings();
    await db.settings.put({ ...current, autoSyncOnChange: enabled });
    showToast(enabled ? 'ذخیره خودکار در پوشه سیستم فعال شد' : 'ذخیره خودکار غیرفعال شد');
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
    const current = await getOrCreateSettings();
    await db.settings.put({ ...current, autoSyncOnChange: false });
    showToast('اتصال پوشه پشتیبان محلی قطع شد');
  };

  const handleDownloadBackup = async () => {
    const res = await exportBackupToDownload();
    const list = await getRollingSnapshots();
    setSnapshots(list);
    showToast(
      `فایل پشتیبان کامل (${res.fileName} - ${toPersianDigits(res.sizeKB)} کیلوبایت) ذخیره شد`
    );
  };

  const handleShareBackup = async () => {
    const res = await shareOrDownloadBackup();
    const list = await getRollingSnapshots();
    setSnapshots(list);
    showToast(
      res.mode === 'shared'
        ? 'فایل پشتیبان از طریق منوی اشتراک‌گذاری دستگاه ارسال شد'
        : `فایل پشتیبان (${res.fileName}) دانلود شد`
    );
  };

  const handleCreateManualSnapshot = async () => {
    const list = await saveRollingSnapshot('نقطه بازگشت دستی');
    setSnapshots(list);
    showToast('نقطه بازگشت جدید با موفقیت ثبت شد');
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
    showToast('اطلاعات با موفقیت بازیابی شد! (نسخه قبلی جهت اطمینان ذخیره شده است)');
  };

  const handleUndoLastRestore = async () => {
    const ok = await restorePreRestoreSafetySnapshot();
    if (ok) showToast('وضعیت پیش از آخرین بازیابی با موفقیت برگردانده شد');
    else showToast('نسخه ایمن پیش از بازیابی موجود نیست', 'info');
  };

  const handleManualCheckUpdate = async () => {
    const res = await updater.checkForUpdates();
    if (res.offline) {
      showToast('شما آفلاین هستید؛ برای بررسی نسخه جدید اینترنت را وصل کنید.', 'info');
    } else if (res.found) {
      showToast(`نسخه جدید (${toPersianDigits(res.remoteVersion || '')}) یافت شد! آماده نصب است.`);
    } else {
      showToast(`برنامه شما به آخرین نسخه (${toPersianDigits(updater.currentVersion)}) به‌روز است.`);
    }
  };

  const historyList = updater.remoteManifest?.history ?? LOCAL_VERSION_MANIFEST.history;

  return (
    <div className="space-y-6">
      {/* ===================== APP UPDATE & CHANGELOG CENTER ===================== */}
      <div className="glass-card p-5 space-y-4 border-brand-200 dark:border-brand-800/70">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-700">
              <RefreshCw className={`w-5 h-5 ${updater.checking ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <h3 className="font-black text-base flex items-center gap-2">
                <span>بروزرسانی برنامه و تاریخچه تغییرات</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-300">
                  نسخه فعلی {toPersianDigits(updater.currentVersion)}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                هنگام انتشار نسخه جدید روی گیت‌هاب، برنامه به‌صورت خودکار اطلاع می‌دهد و بدون حذف اطلاعات شما بروزرسانی می‌شود.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleManualCheckUpdate}
              disabled={updater.checking}
              className="btn-secondary text-xs"
            >
              <RefreshCw className={`w-4 h-4 ${updater.checking ? 'animate-spin' : ''}`} />
              {updater.checking ? 'در حال بررسی...' : 'بررسی بروزرسانی'}
            </button>
            {updater.updateAvailable && (
              <button onClick={updater.applyUpdate} className="btn-primary text-xs">
                نصب نسخه جدید ({toPersianDigits(updater.remoteManifest?.version || '')})
              </button>
            )}
          </div>
        </div>

        {updater.updateAvailable && updater.remoteManifest && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
            <div className="font-bold text-sm text-emerald-900 dark:text-emerald-200">
              نسخه جدید {toPersianDigits(updater.remoteManifest.version)} آماده نصب است — {updater.remoteManifest.title}
            </div>
            <ul className="space-y-1 text-xs text-emerald-800 dark:text-emerald-300">
              {updater.remoteManifest.highlights.map((h) => (
                <li key={h}>• {h}</li>
              ))}
            </ul>
            <button onClick={updater.applyUpdate} className="btn-primary !py-2 text-xs mt-2">
              بروزرسانی و بارگذاری مجدد (اطلاعات شما کاملاً حفظ می‌شود)
            </button>
          </div>
        )}

        {updater.checkError && (
          <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-xl">
            {updater.checkError}
          </div>
        )}

        {/* Release Changelog History */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <History className="w-4 h-4" />
            تاریخچه تغییرات نسخه‌ها (Changelog)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {historyList.map((rel) => (
              <div
                key={rel.version}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-brand-700 dark:text-brand-400">
                    نسخه {toPersianDigits(rel.version)}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {toPersianDigits(rel.releaseDate)}
                  </span>
                </div>
                <div className="font-bold text-xs text-slate-800 dark:text-slate-100">
                  {rel.title}
                </div>
                <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300 pt-1">
                  {rel.changes.map((c) => (
                    <li key={c}>• {c}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ===================== SCHOOL PROFILE ===================== */}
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

      {/* ===================== OFFLINE STORAGE & DATA SURVIVAL CENTER ===================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Layer 1 & 2: Persistent IndexedDB + Auto-Sync Local Folder */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-700">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">حفاظت آفلاین و ذخیره خودکار خارج از مرورگر</h3>
              <p className="text-xs text-slate-500">
                پاک کردن کش (Cache) مرورگر داده‌های IndexedDB را حذف نمی‌کند
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500">حفاظت حافظه دائمی</div>
              <div className="font-bold mt-1 flex items-center gap-1.5">
                {storageInfo.persisted ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      محافظت‌شده (Persistent)
                    </span>
                  </>
                ) : (
                  <span className="text-amber-600">عادی (نصب PWA توصیه می‌شود)</span>
                )}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500">فضای مصرف‌شده آفلاین</div>
              <div className="font-bold mt-1">
                {toPersianDigits(storageInfo.usageMB)} از {toPersianDigits(storageInfo.quotaMB)} مگابایت
              </div>
            </div>
          </div>

          {/* Transparent Platform Explanation */}
          <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 text-[11px] text-sky-900 dark:text-sky-200 leading-relaxed">
            <strong>نکته فنی مهم:</strong> پاک کردن کش (Cached Files) اطلاعات شما را پاک <strong>نمی‌کند</strong>. اما اگر کاربر دستی گزینه «حذف کامل اطلاعات سایت / Uninstall مرورگر» را بزند، سیستم‌عامل تمام حافظه مرورگر را پاک می‌کند. برای مصونیت ۱۰۰٪: در کامپیوتر پوشه خودکار زیر را وصل کنید، و در موبایل هر هفته با دکمه «ارسال سریع بکاپ» نسخه پشتیبان را در فایل‌ها یا پیام‌رسان ذخیره کنید.
          </div>

          {/* File System Access API section */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">همگام‌سازی خودکار در پوشه سیستم (دسکتاپ)</span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  fsSupported
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {fsSupported ? 'پشتیبانی می‌شود' : 'فقط در Chrome/Edge/Brave دسکتاپ'}
              </span>
            </div>

            {fsSupported ? (
              folderName ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-brand-50 dark:bg-brand-950/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-brand-800 dark:text-brand-200">
                        پوشه متصل: {folderName}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        وضعیت:{' '}
                        {autoSyncStatus === 'syncing'
                          ? 'در حال ذخیره خودکار...'
                          : autoSyncStatus === 'synced'
                            ? 'به‌روزرسانی خودکار انجام شد ✓'
                            : autoSyncStatus === 'permission_needed'
                              ? 'برای فعال‌سازی مجدد در این نشست، یک‌بار دکمه ذخیره را بزنید'
                              : 'آماده همگام‌سازی'}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={handleSyncToFolder}
                        className="btn-primary !py-1.5 !px-3 text-xs"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        ذخیره فوری
                      </button>
                      <button
                        onClick={handleDisconnectFolder}
                        className="btn-danger !py-1.5 !px-2.5 text-xs"
                      >
                        قطع
                      </button>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings?.autoSyncOnChange)}
                      onChange={(e) => handleToggleAutoSync(e.target.checked)}
                      className="rounded text-brand-600"
                    />
                    ذخیره خودکار در پوشه سیستم بعد از هر تغییر در برنامه
                  </label>
                </div>
              ) : (
                <button onClick={handleSelectFolder} className="btn-secondary text-xs w-full">
                  <FolderOpen className="w-4 h-4" />
                  انتخاب پوشه پشتیبان روی کامپیوتر (خارج از مرورگر)
                </button>
              )
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                در مرورگرهای موبایل، فایرفاکس و سافاری، از دکمه «ارسال سریع بکاپ به فایل‌ها / تلگرام / ایتا» در ستون مقابل استفاده کنید.
              </p>
            )}
          </div>
        </div>

        {/* Layer 3: Portable Backup, Mobile Share & Rolling 5 Snapshots */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">پشتیبان‌گیری کامل، اشتراک موبایل و اسنپ‌شات‌ها</h3>
              <p className="text-xs text-slate-500">
                انتقال امن بین گوشی و کامپیوتر با امضای سلامت SHA-256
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
          </div>

          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handlePickRestoreFile}
            className="hidden"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button onClick={handleShareBackup} className="btn-primary text-xs">
              <Share2 className="w-4 h-4" />
              ارسال / ذخیره سریع بکاپ
            </button>
            <button onClick={handleDownloadBackup} className="btn-secondary text-xs">
              <Download className="w-4 h-4" />
              دانلود فایل JSON
            </button>
            <button
              onClick={() => restoreInputRef.current?.click()}
              className="btn-secondary text-xs"
            >
              <Upload className="w-4 h-4" />
              بازیابی از فایل پشتیبان
            </button>
            <button onClick={handleUndoLastRestore} className="btn-secondary text-xs">
              <RotateCcw className="w-4 h-4 text-amber-600" />
              بازگشت پیش از آخرین بازیابی
            </button>
          </div>

          {/* Rolling 5 Snapshots */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                نقاط بازگشت داخلی ({toPersianDigits(snapshots.length)} از ۵)
              </span>
              <button
                onClick={handleCreateManualSnapshot}
                className="text-[11px] font-bold text-brand-700 dark:text-brand-400 hover:underline"
              >
                + ثبت نقطه بازگشت الان
              </button>
            </div>
            {snapshots.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                پس از کار با برنامه یا پشتیبان‌گیری، تا ۵ نقطه بازگشت اخیر اینجا نگهداری می‌شوند.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-[11px]"
                  >
                    <div>
                      <span className="font-bold">{snap.label}</span>
                      <span className="text-slate-400 mr-2">
                        {new Date(snap.createdAt).toLocaleString('fa-IR')}
                      </span>
                    </div>
                    <button
                      onClick={() =>
                        setPendingRestore({
                          valid: true,
                          checksumMatched: true,
                          payload: snap.payload,
                        })
                      }
                      className="font-bold text-brand-700 dark:text-brand-400 hover:underline"
                    >
                      بازیابی
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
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

import React, { useState } from 'react';
import {
  Download,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Wifi,
  WifiOff,
  X,
  AlertTriangle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { AppModule, ModuleId } from '../../core/types/module';
import type { AppSettings } from '../../core/types';
import { useAppUpdateContext } from '../../core/hooks/AppUpdateContext';
import { toPersianDigits } from '../../core/jalali/jalali';
import { formatJalaliReadable, getTodayJalaliString } from '../../core/jalali/jalali';

interface LayoutProps {
  modules: AppModule[];
  activeModuleId: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  settings: AppSettings | undefined;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  isOnline: boolean;
  canInstall: boolean;
  onInstallPWA: () => void;
  needsBackupWarning: boolean;
  children: React.ReactNode;
}

const GROUP_LABELS: Record<AppModule['group'], string> = {
  core: 'برنامه‌ریزی و اجرا',
  management: 'مدیریت پرورشی',
  tools: 'مستندات و سامانه',
};

export const Layout: React.FC<LayoutProps> = ({
  modules,
  activeModuleId,
  onSelectModule,
  settings,
  theme,
  onToggleTheme,
  isOnline,
  canInstall,
  onInstallPWA,
  needsBackupWarning,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const updater = useAppUpdateContext();
  const activeMod = modules.find((m) => m.id === activeModuleId) ?? modules[0];
  const mobilePrimary = modules.filter((m) => m.showInMobileNav).slice(0, 4);

  const grouped: Record<AppModule['group'], AppModule[]> = {
    core: modules.filter((m) => m.group === 'core'),
    management: modules.filter((m) => m.group === 'management'),
    tools: modules.filter((m) => m.group === 'tools'),
  };

  const renderNavList = (closeAfter = false) => (
    <div className="space-y-5">
      {(['core', 'management', 'tools'] as const).map((grp) => (
        <div key={grp}>
          <div className="px-3 mb-2 text-[11px] font-bold text-slate-400 dark:text-slate-500">
            {GROUP_LABELS[grp]}
          </div>
          <div className="space-y-1">
            {grouped[grp].map((mod) => {
              const Icon = mod.icon;
              const active = mod.id === activeModuleId;
              return (
                <button
                  key={mod.id}
                  onClick={() => {
                    onSelectModule(mod.id);
                    if (closeAfter) setDrawerOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
                  <span className="truncate">{mod.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 shrink-0 border-l border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen no-print">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 flex items-center justify-center shadow-md shrink-0">
              <img src="./icons/icon-192.svg" alt="پرورشیار" className="w-8 h-8" />
            </div>
            <div className="min-w-0">
              <h1 className="font-black text-lg text-slate-900 dark:text-white leading-tight">
                پرورشیار
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {settings?.schoolName || 'دفتر هوشمند معاونت پرورشی'}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3.5">{renderNavList()}</nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          {canInstall && (
            <button
              onClick={onInstallPWA}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs font-bold border border-amber-200 dark:border-amber-800 transition-all"
            >
              <Download className="w-4 h-4" />
              نصب روی سیستم (PWA)
            </button>
          )}
          <button
            onClick={() => onSelectModule('settings')}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 transition-colors"
            title="مشاهده تاریخچه تغییرات و بررسی بروزرسانی"
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-600" />
              نسخه {toPersianDigits(updater.currentVersion)}
            </span>
            {updater.updateAvailable ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold animate-pulse">
                آپدیت جدید!
              </span>
            ) : (
              <span className="text-[10px] text-slate-400">بروزرسانی</span>
            )}
          </button>
          <div className="flex items-center justify-between px-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              {isOnline ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                  آنلاین (داده محلی)
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-500" />
                  حالت آفلاین فعال
                </>
              )}
            </span>
            <button
              onClick={onToggleTheme}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              title="تغییر تم روشن/تاریک"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800 px-4 sm:px-6 h-16 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="منو"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white truncate">
                {activeMod.title}
              </h2>
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
                {activeMod.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-800 dark:text-brand-300 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{formatJalaliReadable(getTodayJalaliString())}</span>
            </div>

            {!isOnline && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                <WifiOff className="w-3 h-3" />
                آفلاین
              </span>
            )}

            {canInstall && (
              <button
                onClick={onInstallPWA}
                className="lg:hidden p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                title="نصب برنامه"
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={onToggleTheme}
              className="lg:hidden p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="تغییر تم"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* App Update Available Banner */}
        {updater.updateAvailable && !updater.bannerDismissed && (
          <div className="mx-4 sm:mx-6 mt-4 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
            <div className="flex items-center gap-2.5 text-emerald-900 dark:text-emerald-100">
              <RefreshCw className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>
                <strong>نسخه جدید پرورشیار ({toPersianDigits(updater.remoteManifest?.version || '')}) منتشر شد!</strong>{' '}
                {updater.remoteManifest?.title || 'امکانات و بهبودهای جدید آماده نصب هستند (اطلاعات شما حفظ می‌شود).'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onSelectModule('settings')}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 font-bold"
              >
                مشاهده تغییرات
              </button>
              <button
                onClick={updater.applyUpdate}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors"
              >
                بروزرسانی الان
              </button>
              <button
                onClick={updater.dismissUpdateBanner}
                className="p-1 text-emerald-700/70 hover:text-emerald-900"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Backup Safety Reminder Banner */}
        {needsBackupWarning && activeModuleId !== 'settings' && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                اطلاعات شما به‌صورت آفلاین روی این دستگاه نگهداری می‌شود. برای محافظت در برابر پاک شدن داده‌های مرورگر، نسخه پشتیبان تهیه کنید یا پوشه همگام‌سازی محلی تعیین کنید.
              </span>
            </div>
            <button
              onClick={() => onSelectModule('settings')}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition-colors"
            >
              مدیریت پشتیبان‌گیری
            </button>
          </div>
        )}

        {/* Active Module Workspace */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Slide-Over Navigation Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/60 backdrop-blur-sm flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full flex flex-col shadow-2xl">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="./icons/icon-192.svg" alt="پرورشیار" className="w-8 h-8" />
                <div>
                  <div className="font-black text-base">پرورشیار</div>
                  <div className="text-[11px] text-slate-500">{settings?.academicYear}</div>
                </div>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">{renderNavList(true)}</div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 grid grid-cols-5 gap-1 no-print">
        {mobilePrimary.map((mod) => {
          const Icon = mod.icon;
          const active = mod.id === activeModuleId;
          return (
            <button
              key={mod.id}
              onClick={() => onSelectModule(mod.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-semibold transition-all ${
                active
                  ? 'text-brand-700 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/60'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate max-w-full">{mod.shortTitle}</span>
            </button>
          );
        })}
        <button
          onClick={() => setDrawerOpen(true)}
          className="flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-semibold text-slate-500 dark:text-slate-400"
        >
          <Menu className="w-5 h-5 mb-0.5" />
          <span>سایر بخش‌ها</span>
        </button>
      </nav>
    </div>
  );
};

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
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import type { AppModule, ModuleId } from '../../core/types/module';
import type { AppSettings } from '../../core/types';
import { formatJalaliReadable, getTodayJalaliString } from '../../core/jalali/jalali';
import type { ReleaseInfo } from '../../core/hooks/useAppUpdate';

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
  currentVersion: string;
  update: ReleaseInfo | null;
  onReloadForUpdate: () => void;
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
  currentVersion,
  update,
  onReloadForUpdate,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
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
              <img src={`${import.meta.env.BASE_URL}icons/icon-192.svg`} alt="پرورشیار" className="w-8 h-8" />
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

            <button
              onClick={() => setUpdatesOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-bold transition-colors ${
                update
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
              title="نسخه و تغییرات برنامه"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{update ? 'نسخه جدید' : `نسخه ${currentVersion}`}</span>
              {update && <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />}
            </button>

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

      {updatesOpen && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="release-dialog-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setUpdatesOpen(false);
          }}
        >
          <section className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl">
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 text-brand-700 dark:text-brand-300 text-xs font-bold mb-2">
                  <Sparkles className="w-4 h-4" />
                  مرکز به‌روزرسانی پرورشیار
                </div>
                <h3 id="release-dialog-title" className="text-xl font-black text-slate-900 dark:text-white">
                  {update ? update.title || 'نسخه جدید منتشر شد' : 'اطلاعات نسخه برنامه'}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  نسخه نصب‌شده: {currentVersion}
                  {update ? ` • نسخه جدید: ${update.version}` : ''}
                </p>
              </div>
              <button onClick={() => setUpdatesOpen(false)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="بستن">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-6 space-y-5">
              {update ? (
                <>
                  {update.releaseDate && <p className="text-xs text-slate-500">تاریخ انتشار: {update.releaseDate}</p>}
                  {!!update.features?.length && (
                    <div>
                      <h4 className="font-extrabold text-sm mb-2 text-slate-900 dark:text-white">امکانات جدید</h4>
                      <ul className="space-y-2">
                        {update.features.map((feature, index) => (
                          <li key={index} className="flex gap-2 text-sm text-slate-700 dark:text-slate-300 leading-6">
                            <span className="text-emerald-600 font-black">✓</span>{feature}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {!!update.fixes?.length && (
                    <div>
                      <h4 className="font-extrabold text-sm mb-2 text-slate-900 dark:text-white">بهبودها و رفع اشکال</h4>
                      <ul className="space-y-2">
                        {update.fixes.map((fix, index) => (
                          <li key={index} className="flex gap-2 text-sm text-slate-700 dark:text-slate-300 leading-6">
                            <span className="text-sky-600 font-black">•</span>{fix}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3 text-xs leading-6 text-emerald-900 dark:text-emerald-200">
                    برای دریافت نسخه جدید، دکمه به‌روزرسانی را بزنید. اطلاعات ذخیره‌شده شما در پایگاه داده محلی برنامه پاک نمی‌شود.
                  </div>
                  <button onClick={onReloadForUpdate} className="w-full flex items-center justify-center gap-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white font-bold py-3 text-sm">
                    <RefreshCw className="w-4 h-4" />
                    به‌روزرسانی و بارگذاری نسخه جدید
                  </button>
                </>
              ) : (
                <div className="text-sm text-slate-600 dark:text-slate-300 leading-7">
                  <p>نسخه فعلی پرورشیار <strong>{currentVersion}</strong> است.</p>
                  <p className="mt-2">هنگام اتصال به اینترنت، برنامه به‌صورت خودکار انتشار نسخه‌های جدید را بررسی می‌کند و امکانات و تغییرات هر نسخه را در همین قسمت نمایش می‌دهد.</p>
                  <p className="mt-2 text-xs text-slate-500">بررسی نسخه‌ها هر پنج دقیقه و هنگام اتصال مجدد اینترنت انجام می‌شود.</p>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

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
                <img src={`${import.meta.env.BASE_URL}icons/icon-192.svg`} alt="پرورشیار" className="w-8 h-8" />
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

      {/* Mobile Bottom Navigation: every module is directly reachable by horizontal scrolling */}
      <nav
        aria-label="ناوبری بخش‌های پرورشیار"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 no-print"
      >
        <div className="flex items-stretch gap-1 overflow-x-auto overscroll-x-contain px-2 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {modules.map((mod) => {
            const Icon = mod.icon;
            const active = mod.id === activeModuleId;
            return (
              <button
                key={mod.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectModule(mod.id)}
                className={`shrink-0 min-w-[68px] flex flex-col items-center justify-center px-2 py-1.5 rounded-xl text-[10px] font-semibold transition-all ${
                  active
                    ? 'text-brand-700 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/60'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="whitespace-nowrap">{mod.shortTitle}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="shrink-0 min-w-[68px] flex flex-col items-center justify-center px-2 py-1.5 rounded-xl text-[10px] font-semibold text-slate-500 dark:text-slate-400"
          >
            <Menu className="w-5 h-5 mb-0.5" />
            <span className="whitespace-nowrap">همه بخش‌ها</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

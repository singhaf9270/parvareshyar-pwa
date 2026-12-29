import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { db, getOrCreateSettings, requestPersistentStorage } from './core/db/database';
import { ensureBuiltinTemplates, ensureStrategicDefaults } from './core/db/seedData';
import { syncOccasionsBankFromPublic } from './core/storage/occasionsManager';
import { initAutoSyncWatcher } from './core/storage/autoSyncWatcher';
import { APP_VERSION, LOCAL_VERSION_MANIFEST } from './core/version';
import { APP_MODULES } from './core/registry/moduleRegistry';
import { useTheme } from './core/hooks/useTheme';
import { usePWA } from './core/hooks/usePWA';
import { ToastProvider, useToast } from './core/hooks/useToast';
import { AppUpdateProvider, useAppUpdateContext } from './core/hooks/AppUpdateContext';
import { toPersianDigits } from './core/jalali/jalali';
import { Layout } from './shared/components/Layout';
import { Modal } from './shared/components/Modal';
import type { ModuleId, ModuleNavigationPayload } from './core/types/module';

const AppShell: React.FC = () => {
  const [activeModuleId, setActiveModuleId] = useState<ModuleId>('dashboard');
  const [incomingPayload, setIncomingPayload] = useState<ModuleNavigationPayload | null>(null);
  const [booting, setBooting] = useState(true);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);

  const { theme, toggleTheme } = useTheme();
  const { isOnline, canInstall, triggerInstall } = usePWA();
  const { showToast } = useToast();
  const updater = useAppUpdateContext();

  const settings = useLiveQuery(() => db.settings.get('default'));
  const totalUserRecords = useLiveQuery(async () => {
    const [a, s, t] = await Promise.all([
      db.activities.count(),
      db.students.count(),
      db.tournaments.count(),
    ]);
    return a + s + t;
  }, []);

  useEffect(() => {
    async function bootstrap() {
      const currentSettings = await getOrCreateSettings();
      await ensureBuiltinTemplates();
      await ensureStrategicDefaults();
      const [baseCount, periodCount] = await Promise.all([
        db.baseOccasions.count(),
        db.occasionPeriods.count(),
      ]);
      if (
        baseCount === 0 ||
        periodCount === 0 ||
        currentSettings.occasionsBankVersion !== '1405-1406.2.0'
      ) {
        await syncOccasionsBankFromPublic();
      }
      requestPersistentStorage();
      initAutoSyncWatcher();

      // Detect if user just updated from an older version -> show What's New dialog!
      if (currentSettings.lastSeenVersion && currentSettings.lastSeenVersion !== APP_VERSION) {
        setWhatsNewOpen(true);
      } else if (!currentSettings.lastSeenVersion) {
        await db.settings.put({ ...currentSettings, lastSeenVersion: APP_VERSION });
      }

      setBooting(false);
    }
    bootstrap();
  }, []);

  useEffect(() => {
    if (updater.offlineReady) {
      showToast('پرورشیار برای استفاده کاملاً آفلاین روی این دستگاه آماده شد ✓');
    }
  }, [updater.offlineReady, showToast]);

  const closeWhatsNew = async () => {
    setWhatsNewOpen(false);
    const current = await getOrCreateSettings();
    await db.settings.put({ ...current, lastSeenVersion: APP_VERSION });
  };

  const handleNavigate = useCallback((payload: ModuleNavigationPayload) => {
    setActiveModuleId(payload.moduleId);
    if (payload.action || payload.prefill) {
      setIncomingPayload(payload);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearIncomingPayload = useCallback(() => {
    setIncomingPayload(null);
  }, []);

  const needsBackupWarning = useMemo(() => {
    if (!totalUserRecords || totalUserRecords < 3) return false;
    if (!settings?.lastBackupAt) return true;
    const daysSince =
      (Date.now() - new Date(settings.lastBackupAt).getTime()) / (1000 * 60 * 60 * 24);
    return daysSince >= (settings.backupReminderDays || 7);
  }, [settings, totalUserRecords]);

  const activeModule =
    APP_MODULES.find((m) => m.id === activeModuleId) ?? APP_MODULES[0];
  const ActiveComponent = activeModule.component;

  if (booting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 gap-3">
        <img src="./icons/icon-192.svg" alt="پرورشیار" className="w-16 h-16 animate-pulse" />
        <div className="font-bold text-brand-700 dark:text-brand-300 text-sm">
          در حال آماده‌سازی دفتر آفلاین پرورشیار...
        </div>
      </div>
    );
  }

  return (
    <>
      <Layout
        modules={APP_MODULES}
        activeModuleId={activeModuleId}
        onSelectModule={(id) => {
          setIncomingPayload(null);
          setActiveModuleId(id);
        }}
        settings={settings}
        theme={theme}
        onToggleTheme={toggleTheme}
        isOnline={isOnline}
        canInstall={canInstall}
        onInstallPWA={async () => {
          const accepted = await triggerInstall();
          if (accepted) showToast('پرورشیار با موفقیت روی دستگاه شما نصب شد!');
        }}
        needsBackupWarning={needsBackupWarning}
      >
        <ActiveComponent
          onNavigate={handleNavigate}
          incomingPayload={incomingPayload}
          clearIncomingPayload={clearIncomingPayload}
        />
      </Layout>

      {/* Post-Update What's New Modal */}
      <Modal
        open={whatsNewOpen}
        onClose={closeWhatsNew}
        title={`پرورشیار به نسخه ${toPersianDigits(APP_VERSION)} بروزرسانی شد!`}
        subtitle={LOCAL_VERSION_MANIFEST.title}
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-brand-50 dark:bg-brand-950/40 flex items-center gap-2.5 text-xs font-bold text-brand-800 dark:text-brand-200">
            <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
            <span>تمام داده‌های قبلی شما بدون تغییر حفظ شدند. امکانات تازه این نسخه:</span>
          </div>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-200">
            {LOCAL_VERSION_MANIFEST.highlights.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-end pt-2">
            <button onClick={closeWhatsNew} className="btn-primary text-xs">
              عالیه، بریم ادامه بدیم!
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
};

export const App: React.FC = () => (
  <ToastProvider>
    <AppUpdateProvider>
      <AppShell />
    </AppUpdateProvider>
  </ToastProvider>
);

export default App;

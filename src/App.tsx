import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getOrCreateSettings, requestPersistentStorage } from './core/db/database';
import { ensureBuiltinTemplates } from './core/db/seedData';
import { syncOccasionsBankFromPublic } from './core/storage/occasionsManager';
import { APP_MODULES } from './core/registry/moduleRegistry';
import { useTheme } from './core/hooks/useTheme';
import { usePWA } from './core/hooks/usePWA';
import { useAppUpdate } from './core/hooks/useAppUpdate';
import { ToastProvider, useToast } from './core/hooks/useToast';
import { Layout } from './shared/components/Layout';
import type { ModuleId, ModuleNavigationPayload } from './core/types/module';

const AppShell: React.FC = () => {
  const [activeModuleId, setActiveModuleId] = useState<ModuleId>('dashboard');
  const [incomingPayload, setIncomingPayload] = useState<ModuleNavigationPayload | null>(null);
  const [booting, setBooting] = useState(true);

  const { theme, toggleTheme } = useTheme();
  const { isOnline, canInstall, triggerInstall } = usePWA();
  const { currentVersion, update } = useAppUpdate();
  const { showToast } = useToast();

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
      await getOrCreateSettings();
      await ensureBuiltinTemplates();
      const baseCount = await db.baseOccasions.count();
      if (baseCount === 0) {
        await syncOccasionsBankFromPublic();
      }
      requestPersistentStorage();
      setBooting(false);
    }
    bootstrap();
  }, []);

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
        <img src={`${import.meta.env.BASE_URL}icons/icon-192.svg`} alt="پرورشیار" className="w-16 h-16 animate-pulse" />
        <div className="font-bold text-brand-700 dark:text-brand-300 text-sm">
          در حال آماده‌سازی دفتر آفلاین پرورشیار...
        </div>
      </div>
    );
  }

  return (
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
      currentVersion={currentVersion}
      update={update}
      onReloadForUpdate={() => window.location.reload()}
    >
      <ActiveComponent
        onNavigate={handleNavigate}
        incomingPayload={incomingPayload}
        clearIncomingPayload={clearIncomingPayload}
      />
    </Layout>
  );
};

export const App: React.FC = () => (
  <ToastProvider>
    <AppShell />
  </ToastProvider>
);

export default App;

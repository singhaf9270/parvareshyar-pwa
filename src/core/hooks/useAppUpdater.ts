import { useCallback, useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import {
  APP_VERSION,
  LOCAL_VERSION_MANIFEST,
  compareVersions,
  type RemoteVersionManifest,
} from '../version';

export interface AppUpdaterState {
  currentVersion: string;
  offlineReady: boolean;
  updateAvailable: boolean;
  remoteManifest: RemoteVersionManifest | null;
  checking: boolean;
  lastCheckedAt: string | null;
  checkError: string | null;
  checkForUpdates: () => Promise<{ found: boolean; remoteVersion?: string; offline?: boolean }>;
  applyUpdate: () => Promise<void>;
  dismissUpdateBanner: () => void;
  bannerDismissed: boolean;
}

export function useAppUpdater(): AppUpdaterState {
  const [remoteManifest, setRemoteManifest] = useState<RemoteVersionManifest | null>(null);
  const [checking, setChecking] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [swReg, setSwReg] = useState<ServiceWorkerRegistration | null>(null);

  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (registration) setSwReg(registration);
    },
    onRegisterError() {
      // Dev mode or non-HTTPS environment: ignore gracefully
    },
  });

  const checkForUpdates = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setCheckError('برای بررسی بروزرسانی نیاز به اتصال اینترنت دارید. برنامه هم‌اکنون به‌صورت کامل آفلاین کار می‌کند.');
      return { found: false, offline: true };
    }

    setChecking(true);
    setCheckError(null);
    try {
      // Ask SW to check for byte-level update too
      if (swReg) {
        await swReg.update().catch(() => {});
      }

      const baseUrl = import.meta.env.BASE_URL || './';
      const versionUrl = `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}version.json?t=${Date.now()}`;
      const res = await fetch(versionUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('فایل نسخه سرور در دسترس نیست');
      const manifest = (await res.json()) as RemoteVersionManifest;
      setRemoteManifest(manifest);
      setLastCheckedAt(new Date().toISOString());

      const isNewer = compareVersions(manifest.version, APP_VERSION) > 0;
      if (isNewer) setBannerDismissed(false);
      return { found: isNewer || needRefresh, remoteVersion: manifest.version };
    } catch {
      setCheckError('خطا در ارتباط با سرور برای بررسی نسخه جدید.');
      return { found: needRefresh };
    } finally {
      setChecking(false);
    }
  }, [swReg, needRefresh]);

  // Automatic silent check on startup (when online) + every 30 minutes
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      checkForUpdates();
    }
    const timer = window.setInterval(() => {
      if (navigator.onLine) checkForUpdates();
    }, 30 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [checkForUpdates]);

  const remoteIsNewer =
    remoteManifest !== null && compareVersions(remoteManifest.version, APP_VERSION) > 0;
  const updateAvailable = needRefresh || remoteIsNewer;

  const applyUpdate = useCallback(async () => {
    // 1. Tell waiting Service Worker to activate and reload
    if (needRefresh) {
      await updateServiceWorker(true);
      return;
    }
    // 2. If version.json changed before SW caught up, force SW update + clean reload (IndexedDB is 100% preserved!)
    try {
      if (swReg) {
        await swReg.update();
        if (swReg.waiting) {
          swReg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((k) => !k.includes('google-fonts'))
            .map((k) => caches.delete(k))
        );
      }
    } catch {
      // ignore cache cleanup error
    }
    window.location.reload();
  }, [needRefresh, swReg, updateServiceWorker]);

  return {
    currentVersion: APP_VERSION,
    offlineReady,
    updateAvailable,
    remoteManifest: remoteManifest ?? LOCAL_VERSION_MANIFEST,
    checking,
    lastCheckedAt,
    checkError,
    checkForUpdates,
    applyUpdate,
    dismissUpdateBanner: () => setBannerDismissed(true),
    bannerDismissed,
  };
}

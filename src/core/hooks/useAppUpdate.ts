import { useCallback, useEffect, useState } from 'react';
import { APP_VERSION } from '../version';

export interface ReleaseInfo {
  version: string;
  releaseDate?: string;
  title?: string;
  features?: string[];
  fixes?: string[];
}

interface AppUpdateState {
  currentVersion: string;
  update: ReleaseInfo | null;
  checkNow: () => Promise<void>;
}

export function useAppUpdate(): AppUpdateState {
  const currentVersion = APP_VERSION;
  const [update, setUpdate] = useState<ReleaseInfo | null>(null);

  const checkNow = useCallback(async () => {
    if (!navigator.onLine) return;
    try {
      const url = `${import.meta.env.BASE_URL}version.json?t=${Date.now()}`;
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) return;
      const release = (await response.json()) as ReleaseInfo;
      if (release.version && release.version !== currentVersion) {
        setUpdate(release);
      } else {
        setUpdate(null);
      }
    } catch {
      // Update checks are best-effort; the app remains fully usable offline.
    }
  }, [currentVersion]);

  useEffect(() => {
    void checkNow();
    const interval = window.setInterval(() => void checkNow(), 5 * 60 * 1000);
    const onOnline = () => void checkNow();
    window.addEventListener('online', onOnline);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', onOnline);
    };
  }, [checkNow]);

  return { currentVersion, update, checkNow };
}

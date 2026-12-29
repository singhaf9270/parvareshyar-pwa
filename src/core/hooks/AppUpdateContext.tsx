import React, { createContext, useContext } from 'react';
import { useAppUpdater, type AppUpdaterState } from './useAppUpdater';
import { APP_VERSION, LOCAL_VERSION_MANIFEST } from '../version';

const defaultVal: AppUpdaterState = {
  currentVersion: APP_VERSION,
  offlineReady: false,
  updateAvailable: false,
  remoteManifest: LOCAL_VERSION_MANIFEST,
  checking: false,
  lastCheckedAt: null,
  checkError: null,
  checkForUpdates: async () => ({ found: false }),
  applyUpdate: async () => {},
  dismissUpdateBanner: () => {},
  bannerDismissed: false,
};

const AppUpdateContext = createContext<AppUpdaterState>(defaultVal);

export const AppUpdateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const updater = useAppUpdater();
  return <AppUpdateContext.Provider value={updater}>{children}</AppUpdateContext.Provider>;
};

export const useAppUpdateContext = () => useContext(AppUpdateContext);

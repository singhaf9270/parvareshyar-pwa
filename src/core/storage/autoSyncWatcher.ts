import { db } from '../db/database';
import { getSavedFolderHandle, isFileSystemAccessSupported, syncBackupToLocalFolder } from './localFolderSync';
import { saveRollingSnapshot } from './backupEngine';

export type AutoSyncStatus = 'idle' | 'syncing' | 'synced' | 'permission_needed' | 'error';

type Listener = (status: AutoSyncStatus, lastSyncAt?: string) => void;

let installed = false;
let debounceTimer: number | null = null;
let snapshotCounter = 0;
let currentStatus: AutoSyncStatus = 'idle';
let lastSyncAt: string | undefined;
const listeners = new Set<Listener>();

function emit(status: AutoSyncStatus, ts?: string) {
  currentStatus = status;
  if (ts) lastSyncAt = ts;
  listeners.forEach((fn) => fn(currentStatus, lastSyncAt));
}

export function subscribeAutoSync(fn: Listener): () => void {
  listeners.add(fn);
  fn(currentStatus, lastSyncAt);
  return () => listeners.delete(fn);
}

async function runAutoSync() {
  try {
    const settings = await db.settings.get('default');
    snapshotCounter += 1;

    // Every 8th write batch, silently save an internal rolling snapshot too
    if (snapshotCounter % 8 === 0) {
      await saveRollingSnapshot('ذخیره خودکار دوره‌ای').catch(() => {});
    }

    if (!settings?.autoSyncOnChange || !isFileSystemAccessSupported()) return;

    const handle = await getSavedFolderHandle();
    if (!handle) return;

    // Do NOT trigger a browser permission prompt in background (requires user gesture);
    // only write silently if permission is already granted!
    const perm = (await handle.queryPermission?.({ mode: 'readwrite' })) ?? 'prompt';
    if (perm !== 'granted') {
      emit('permission_needed');
      return;
    }

    emit('syncing');
    await syncBackupToLocalFolder(false);
    emit('synced', new Date().toISOString());
  } catch {
    emit('error');
  }
}

function scheduleSync() {
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
  }
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    runAutoSync();
  }, 2500);
}

/**
 * Installs lightweight Dexie write hooks on all user-facing tables so any change
 * automatically triggers a debounced local-folder sync (when enabled by user).
 */
export function initAutoSyncWatcher(): void {
  if (installed) return;
  installed = true;

  const watchedTables = [
    db.classrooms,
    db.students,
    db.studentGroups,
    db.activities,
    db.tournaments,
    db.camps,
    db.prayerRecords,
    db.awards,
    db.budget,
    db.archiveDocs,
    db.customOccasions,
    db.occasionOverrides,
    db.ministryPriorities,
    db.councilPlan,
    db.morningSchedule,
    db.leaguePoints,
    db.studentRoles,
    db.goodDeeds,
    db.honorWall,
  ];

  for (const table of watchedTables) {
    table.hook('creating', () => {
      scheduleSync();
    });
    table.hook('updating', () => {
      scheduleSync();
    });
    table.hook('deleting', () => {
      scheduleSync();
    });
  }
}

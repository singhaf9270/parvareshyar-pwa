import { db, getOrCreateSettings } from '../db/database';
import { getTodayJalaliString } from '../jalali/jalali';
import type { BackupPayload } from '../types';

export const CURRENT_SCHEMA_VERSION = 2;

async function computeChecksum(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a-${(h >>> 0).toString(16)}`;
}

export async function createBackupPayload(): Promise<BackupPayload> {
  const [
    settings,
    baseOccasions,
    occasionPeriods,
    occasionOverrides,
    customOccasions,
    classrooms,
    students,
    studentGroups,
    activities,
    tournaments,
    camps,
    prayerRecords,
    awards,
    templates,
    budget,
    archiveDocs,
    ministryPriorities,
    councilPlan,
    morningSchedule,
    leaguePoints,
    studentRoles,
    goodDeeds,
    honorWall,
  ] = await Promise.all([
    db.settings.toArray(),
    db.baseOccasions.toArray(),
    db.occasionPeriods.toArray(),
    db.occasionOverrides.toArray(),
    db.customOccasions.toArray(),
    db.classrooms.toArray(),
    db.students.toArray(),
    db.studentGroups.toArray(),
    db.activities.toArray(),
    db.tournaments.toArray(),
    db.camps.toArray(),
    db.prayerRecords.toArray(),
    db.awards.toArray(),
    db.templates.toArray(),
    db.budget.toArray(),
    db.archiveDocs.toArray(),
    db.ministryPriorities.toArray(),
    db.councilPlan.toArray(),
    db.morningSchedule.toArray(),
    db.leaguePoints.toArray(),
    db.studentRoles.toArray(),
    db.goodDeeds.toArray(),
    db.honorWall.toArray(),
  ]);

  const data = {
    settings,
    baseOccasions,
    occasionPeriods,
    occasionOverrides,
    customOccasions,
    classrooms,
    students,
    studentGroups,
    activities,
    tournaments,
    camps,
    prayerRecords,
    awards,
    templates,
    budget,
    archiveDocs,
    ministryPriorities,
    councilPlan,
    morningSchedule,
    leaguePoints,
    studentRoles,
    goodDeeds,
    honorWall,
  };

  const counts: Record<string, number> = {
    students: students.length,
    classrooms: classrooms.length,
    activities: activities.length,
    tournaments: tournaments.length,
    camps: camps.length,
    prayerRecords: prayerRecords.length,
    awards: awards.length,
    budget: budget.length,
    archiveDocs: archiveDocs.length,
    customOccasions: customOccasions.length,
    leaguePoints: leaguePoints.length,
    goodDeeds: goodDeeds.length,
  };

  const serializedData = JSON.stringify(data);
  const checksum = await computeChecksum(serializedData);

  return {
    app: 'parvareshyar',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    jalaliDate: getTodayJalaliString(),
    checksum,
    counts,
    data,
  };
}

export async function exportBackupToDownload(): Promise<{ fileName: string; sizeKB: number }> {
  const payload = await createBackupPayload();
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const safeDate = payload.jalaliDate.replace(/\//g, '-');
  const fileName = `parvareshyar-backup-${safeDate}.json`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  const settings = await getOrCreateSettings();
  await db.settings.put({ ...settings, lastBackupAt: payload.exportedAt });

  return { fileName, sizeKB: Math.round((blob.size / 1024) * 10) / 10 };
}

export interface BackupValidationResult {
  valid: boolean;
  checksumMatched: boolean;
  error?: string;
  payload?: BackupPayload;
}

export async function validateBackupFile(rawText: string): Promise<BackupValidationResult> {
  try {
    const parsed = JSON.parse(rawText) as BackupPayload;
    if (!parsed || parsed.app !== 'parvareshyar' || !parsed.data) {
      return {
        valid: false,
        checksumMatched: false,
        error: 'این فایل مربوط به سامانه پرورشیار نیست یا ساختار آن آسیب دیده است.',
      };
    }

    const expectedChecksum = await computeChecksum(JSON.stringify(parsed.data));
    const checksumMatched = !parsed.checksum || parsed.checksum === expectedChecksum;

    return {
      valid: true,
      checksumMatched,
      payload: parsed,
    };
  } catch {
    return {
      valid: false,
      checksumMatched: false,
      error: 'قالب JSON فایل پشتیبان نامعتبر است.',
    };
  }
}

export async function restoreFromBackupPayload(
  payload: BackupPayload,
  createSafetySnapshotFirst = true
): Promise<void> {
  if (createSafetySnapshotFirst) {
    const currentSnapshot = await createBackupPayload();
    await db.kvStore.put({
      key: 'pre_restore_safety_snapshot',
      value: currentSnapshot,
    });
  }

  const d = payload.data;
  await db.transaction(
    'rw',
    [
      db.settings,
      db.baseOccasions,
      db.occasionPeriods,
      db.occasionOverrides,
      db.customOccasions,
      db.classrooms,
      db.students,
      db.studentGroups,
      db.activities,
      db.tournaments,
      db.camps,
      db.prayerRecords,
      db.awards,
      db.templates,
      db.budget,
      db.archiveDocs,
      db.ministryPriorities,
      db.councilPlan,
      db.morningSchedule,
      db.leaguePoints,
      db.studentRoles,
      db.goodDeeds,
      db.honorWall,
    ],
    async () => {
      await Promise.all([
        db.settings.clear(),
        db.baseOccasions.clear(),
        db.occasionPeriods.clear(),
        db.occasionOverrides.clear(),
        db.customOccasions.clear(),
        db.classrooms.clear(),
        db.students.clear(),
        db.studentGroups.clear(),
        db.activities.clear(),
        db.tournaments.clear(),
        db.camps.clear(),
        db.prayerRecords.clear(),
        db.awards.clear(),
        db.templates.clear(),
        db.budget.clear(),
        db.archiveDocs.clear(),
        db.ministryPriorities.clear(),
        db.councilPlan.clear(),
        db.morningSchedule.clear(),
        db.leaguePoints.clear(),
        db.studentRoles.clear(),
        db.goodDeeds.clear(),
        db.honorWall.clear(),
      ]);

      if (d.settings?.length) await db.settings.bulkPut(d.settings);
      if (d.baseOccasions?.length) await db.baseOccasions.bulkPut(d.baseOccasions);
      if (d.occasionPeriods?.length) await db.occasionPeriods.bulkPut(d.occasionPeriods);
      if (d.occasionOverrides?.length) await db.occasionOverrides.bulkPut(d.occasionOverrides);
      if (d.customOccasions?.length) await db.customOccasions.bulkPut(d.customOccasions);
      if (d.classrooms?.length) await db.classrooms.bulkPut(d.classrooms);
      if (d.students?.length) await db.students.bulkPut(d.students);
      if (d.studentGroups?.length) await db.studentGroups.bulkPut(d.studentGroups);
      if (d.activities?.length) await db.activities.bulkPut(d.activities);
      if (d.tournaments?.length) await db.tournaments.bulkPut(d.tournaments);
      if (d.camps?.length) await db.camps.bulkPut(d.camps);
      if (d.prayerRecords?.length) await db.prayerRecords.bulkPut(d.prayerRecords);
      if (d.awards?.length) await db.awards.bulkPut(d.awards);
      if (d.templates?.length) await db.templates.bulkPut(d.templates);
      if (d.budget?.length) await db.budget.bulkPut(d.budget);
      if (d.archiveDocs?.length) await db.archiveDocs.bulkPut(d.archiveDocs);
      if (d.ministryPriorities?.length) await db.ministryPriorities.bulkPut(d.ministryPriorities);
      if (d.councilPlan?.length) await db.councilPlan.bulkPut(d.councilPlan);
      if (d.morningSchedule?.length) await db.morningSchedule.bulkPut(d.morningSchedule);
      if (d.leaguePoints?.length) await db.leaguePoints.bulkPut(d.leaguePoints);
      if (d.studentRoles?.length) await db.studentRoles.bulkPut(d.studentRoles);
      if (d.goodDeeds?.length) await db.goodDeeds.bulkPut(d.goodDeeds);
      if (d.honorWall?.length) await db.honorWall.bulkPut(d.honorWall);
    }
  );
}

export async function restorePreRestoreSafetySnapshot(): Promise<boolean> {
  const entry = await db.kvStore.get('pre_restore_safety_snapshot');
  if (!entry?.value) return false;
  await restoreFromBackupPayload(entry.value as BackupPayload, false);
  return true;
}
export interface SnapshotSummary {
  id: string;
  createdAt: string;
  jalaliDate: string;
  label: string;
  counts: Record<string, number>;
  payload: BackupPayload;
}

const SNAPSHOT_HISTORY_KEY = 'rolling_snapshot_history';
const MAX_SNAPSHOTS = 5;

export async function saveRollingSnapshot(label = 'نسخه خودکار'): Promise<SnapshotSummary[]> {
  const payload = await createBackupPayload();
  const entry = await db.kvStore.get(SNAPSHOT_HISTORY_KEY);
  const existing = Array.isArray(entry?.value) ? (entry.value as SnapshotSummary[]) : [];

  const nextItem: SnapshotSummary = {
    id: `snap_${Date.now()}`,
    createdAt: payload.exportedAt,
    jalaliDate: payload.jalaliDate,
    label,
    counts: payload.counts,
    payload,
  };

  const updated = [nextItem, ...existing].slice(0, MAX_SNAPSHOTS);
  await db.kvStore.put({ key: SNAPSHOT_HISTORY_KEY, value: updated });
  return updated;
}

export async function getRollingSnapshots(): Promise<SnapshotSummary[]> {
  const entry = await db.kvStore.get(SNAPSHOT_HISTORY_KEY);
  return Array.isArray(entry?.value) ? (entry.value as SnapshotSummary[]) : [];
}

/**
 * Shares the full JSON backup directly via OS Share Sheet (ideal for Android/iOS to save to
 * Files, iCloud, Google Drive, Telegram Saved Messages, or Eitaa outside the browser),
 * with automatic fallback to standard file download.
 */
export async function shareOrDownloadBackup(): Promise<{
  mode: 'shared' | 'downloaded';
  fileName: string;
  sizeKB: number;
}> {
  const payload = await createBackupPayload();
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const safeDate = payload.jalaliDate.replace(/\//g, '-');
  const fileName = `parvareshyar-backup-${safeDate}.json`;
  const sizeKB = Math.round((blob.size / 1024) * 10) / 10;

  const file = new File([blob], fileName, { type: 'application/json' });
  let mode: 'shared' | 'downloaded' = 'downloaded';

  if (
    typeof navigator !== 'undefined' &&
    navigator.canShare &&
    navigator.canShare({ files: [file] }) &&
    navigator.share
  ) {
    try {
      await navigator.share({
        title: `پشتیبان سامانه پرورشیار (${payload.jalaliDate})`,
        text: 'فایل پشتیبان کامل دفتر معاونت پرورشی',
        files: [file],
      });
      mode = 'shared';
    } catch {
      // Fall back to download if user dismissed or OS blocked
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  } else {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const settings = await getOrCreateSettings();
  await db.settings.put({ ...settings, lastBackupAt: payload.exportedAt });
  await saveRollingSnapshot('پشتیبان دستی').catch(() => {});

  return { mode, fileName, sizeKB };
}

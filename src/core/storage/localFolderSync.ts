import { db, getOrCreateSettings } from '../db/database';
import { createBackupPayload } from './backupEngine';

interface WritableStreamLike {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

interface FileHandleLike {
  createWritable(): Promise<WritableStreamLike>;
}

export interface DirectoryHandleLike {
  name: string;
  queryPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandleLike>;
}

declare global {
  interface Window {
    showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<DirectoryHandleLike>;
  }
}

const FOLDER_HANDLE_KEY = 'local_backup_directory_handle';

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export async function selectLocalBackupFolder(): Promise<{ name: string }> {
  if (!isFileSystemAccessSupported() || !window.showDirectoryPicker) {
    throw new Error(
      'مرورگر فعلی از دسترسی مستقیم به پوشه (File System Access API) پشتیبانی نمی‌کند. در این دستگاه از دانلود فایل پشتیبان استفاده کنید.'
    );
  }
  const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
  await db.kvStore.put({ key: FOLDER_HANDLE_KEY, value: handle });
  return { name: handle.name };
}

export async function getSavedFolderHandle(): Promise<DirectoryHandleLike | null> {
  const entry = await db.kvStore.get(FOLDER_HANDLE_KEY);
  return (entry?.value as DirectoryHandleLike) ?? null;
}

export async function clearSavedFolderHandle(): Promise<void> {
  await db.kvStore.delete(FOLDER_HANDLE_KEY);
}

export async function syncBackupToLocalFolder(alsoWriteHistoryCopy = true): Promise<{
  folderName: string;
  fileName: string;
}> {
  const handle = await getSavedFolderHandle();
  if (!handle) {
    throw new Error('ابتدا یک پوشه پشتیبان روی دستگاه انتخاب کنید.');
  }

  let perm = (await handle.queryPermission?.({ mode: 'readwrite' })) ?? 'granted';
  if (perm !== 'granted' && handle.requestPermission) {
    perm = await handle.requestPermission({ mode: 'readwrite' });
  }
  if (perm !== 'granted') {
    throw new Error('دسترسی نوشتن در پوشه انتخاب‌شده توسط مرورگر تأیید نشد.');
  }

  const payload = await createBackupPayload();
  const content = JSON.stringify(payload, null, 2);

  const latestFileName = 'parvareshyar-latest-backup.json';
  const latestHandle = await handle.getFileHandle(latestFileName, { create: true });
  const writable = await latestHandle.createWritable();
  await writable.write(content);
  await writable.close();

  if (alsoWriteHistoryCopy) {
    const safeDate = payload.jalaliDate.replace(/\//g, '-');
    const historyName = `parvareshyar-snapshot-${safeDate}.json`;
    const histHandle = await handle.getFileHandle(historyName, { create: true });
    const histWritable = await histHandle.createWritable();
    await histWritable.write(content);
    await histWritable.close();
  }

  const settings = await getOrCreateSettings();
  await db.settings.put({
    ...settings,
    lastLocalSyncAt: payload.exportedAt,
    lastBackupAt: payload.exportedAt,
  });

  return { folderName: handle.name, fileName: latestFileName };
}

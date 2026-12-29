import { db, getOrCreateSettings } from '../db/database';
import type {
  CustomOccasion,
  MergedOccasion,
  OccasionBankFile,
  OccasionBase,
  OccasionOverride,
} from '../types';

/**
 * Loads the independent occasions bank from /data/occasions-bank.json into IndexedDB
 * WITHOUT overwriting or deleting any user overrides or custom occasions!
 */
export async function syncOccasionsBankFromPublic(): Promise<{
  version: string;
  count: number;
  fromNetwork: boolean;
}> {
  const existingCount = await db.baseOccasions.count();
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/occasions-bank.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error('Bank fetch failed');
    const bank: OccasionBankFile = await res.json();
    if (!Array.isArray(bank.occasions)) throw new Error('Invalid occasions bank format');

    await db.transaction('rw', [db.baseOccasions, db.settings], async () => {
      await db.baseOccasions.clear();
      await db.baseOccasions.bulkPut(bank.occasions);
      const settings = await getOrCreateSettings();
      await db.settings.put({
        ...settings,
        occasionsBankVersion: bank.bankVersion || '1.0.0',
      });
    });

    return {
      version: bank.bankVersion || '1.0.0',
      count: bank.occasions.length,
      fromNetwork: true,
    };
  } catch {
    const settings = await getOrCreateSettings();
    return {
      version: settings.occasionsBankVersion,
      count: existingCount,
      fromNetwork: false,
    };
  }
}

/**
 * Imports a user-provided updated occasions-bank.json file while preserving 100% of
 * user overrides (edits, notes, disabled flags) and custom school occasions.
 */
export async function importExternalOccasionsBank(rawJson: string): Promise<{
  version: string;
  importedCount: number;
  preservedOverrides: number;
  preservedCustom: number;
}> {
  const parsed: OccasionBankFile = JSON.parse(rawJson);
  if (!parsed || !Array.isArray(parsed.occasions)) {
    throw new Error('ساختار فایل بانک مناسبت‌ها معتبر نیست. آرایه occasions یافت نشد.');
  }

  const validItems: OccasionBase[] = parsed.occasions.filter(
    (item) =>
      item &&
      typeof item.id === 'string' &&
      typeof item.title === 'string' &&
      typeof item.month === 'number' &&
      item.month >= 1 &&
      item.month <= 12 &&
      typeof item.day === 'number' &&
      item.day >= 1 &&
      item.day <= 31
  );

  if (validItems.length === 0) {
    throw new Error('هیچ مناسبت معتبری در این فایل یافت نشد.');
  }

  await db.transaction('rw', [db.baseOccasions, db.settings], async () => {
    await db.baseOccasions.clear();
    await db.baseOccasions.bulkPut(validItems);
    const settings = await getOrCreateSettings();
    await db.settings.put({
      ...settings,
      occasionsBankVersion: parsed.bankVersion || `custom-${new Date().toISOString().slice(0, 10)}`,
    });
  });

  const [preservedOverrides, preservedCustom] = await Promise.all([
    db.occasionOverrides.count(),
    db.customOccasions.count(),
  ]);

  return {
    version: parsed.bankVersion || 'سفارشی',
    importedCount: validItems.length,
    preservedOverrides,
    preservedCustom,
  };
}

export async function exportOccasionsBankJson(): Promise<string> {
  const [base, settings] = await Promise.all([
    db.baseOccasions.toArray(),
    getOrCreateSettings(),
  ]);
  const payload: OccasionBankFile = {
    bankVersion: settings.occasionsBankVersion,
    updatedAt: new Date().toISOString().slice(0, 10),
    description: 'خروجی بانک مناسبت‌های سامانه پرورشیار',
    occasions: base,
  };
  return JSON.stringify(payload, null, 2);
}

export function mergeOccasions(
  baseList: OccasionBase[],
  overrides: OccasionOverride[],
  customs: CustomOccasion[],
  targetYear?: number
): MergedOccasion[] {
  const overrideMap = new Map<string, OccasionOverride>();
  for (const ov of overrides) {
    overrideMap.set(ov.id, ov);
  }

  const merged: MergedOccasion[] = baseList.map((item) => {
    const ov = overrideMap.get(item.id);
    return {
      id: item.id,
      title: ov?.customTitle ?? item.title,
      month: ov?.customMonth ?? item.month,
      day: ov?.customDay ?? item.day,
      category: item.category,
      isHoliday: Boolean(item.isHoliday),
      description: ov?.customDescription ?? item.description ?? '',
      suggestedActivities: item.suggestedActivities ?? [],
      notes: ov?.notes ?? '',
      disabled: Boolean(ov?.disabled),
      source: 'bank',
      isModified: Boolean(ov),
    };
  });

  for (const custom of customs) {
    if (targetYear && custom.year && custom.year !== targetYear) continue;
    merged.push({
      id: custom.id,
      title: custom.title,
      month: custom.month,
      day: custom.day,
      year: custom.year,
      category: custom.category,
      isHoliday: Boolean(custom.isHoliday),
      description: custom.description ?? '',
      suggestedActivities: custom.suggestedActivities ?? [],
      notes: custom.notes ?? '',
      disabled: false,
      source: 'custom',
      isModified: false,
    });
  }

  return merged.sort((a, b) => a.month - b.month || a.day - b.day);
}

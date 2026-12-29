import { db, getOrCreateSettings } from '../db/database';
import type {
  CustomOccasion,
  MergedOccasion,
  OccasionBankFile,
  OccasionBase,
  OccasionOverride,
  OccasionPeriod,
} from '../types';

export async function syncOccasionsBankFromPublic(): Promise<{
  version: string;
  count: number;
  periodsCount: number;
  fromNetwork: boolean;
}> {
  const existingCount = await db.baseOccasions.count();
  const existingPeriods = await db.occasionPeriods.count();
  try {
    const baseUrl = import.meta.env.BASE_URL || './';
    const bankUrl = `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}data/occasions-bank.json`;
    const res = await fetch(bankUrl, { cache: 'no-cache' });
    if (!res.ok) throw new Error('Bank fetch failed');
    const bank: OccasionBankFile = await res.json();
    if (!Array.isArray(bank.occasions)) throw new Error('Invalid occasions bank format');

    await db.transaction('rw', [db.baseOccasions, db.occasionPeriods, db.settings], async () => {
      await db.baseOccasions.clear();
      await db.baseOccasions.bulkPut(bank.occasions);
      if (Array.isArray(bank.periods)) {
        await db.occasionPeriods.clear();
        await db.occasionPeriods.bulkPut(bank.periods);
      }
      const settings = await getOrCreateSettings();
      await db.settings.put({
        ...settings,
        occasionsBankVersion: bank.bankVersion || '1405-1406.2.0',
      });
    });

    return {
      version: bank.bankVersion || '1405-1406.2.0',
      count: bank.occasions.length,
      periodsCount: bank.periods?.length ?? 0,
      fromNetwork: true,
    };
  } catch {
    const settings = await getOrCreateSettings();
    return {
      version: settings.occasionsBankVersion,
      count: existingCount,
      periodsCount: existingPeriods,
      fromNetwork: false,
    };
  }
}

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

  await db.transaction('rw', [db.baseOccasions, db.occasionPeriods, db.settings], async () => {
    await db.baseOccasions.clear();
    await db.baseOccasions.bulkPut(validItems);
    if (Array.isArray(parsed.periods)) {
      await db.occasionPeriods.clear();
      await db.occasionPeriods.bulkPut(parsed.periods);
    }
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
  const [base, periods, settings] = await Promise.all([
    db.baseOccasions.toArray(),
    db.occasionPeriods.toArray(),
    getOrCreateSettings(),
  ]);
  const payload: OccasionBankFile = {
    bankVersion: settings.occasionsBankVersion,
    updatedAt: new Date().toISOString().slice(0, 10),
    description: 'خروجی بانک مناسبت‌ها و بازه‌های مناسبتی سامانه پرورشیار',
    occasions: base,
    periods,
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

  const merged: MergedOccasion[] = [];

  for (const item of baseList) {
    if (targetYear && item.year && item.year !== targetYear) continue;
    const ov = overrideMap.get(item.id);
    merged.push({
      id: item.id,
      title: ov?.customTitle ?? item.title,
      month: ov?.customMonth ?? item.month,
      day: ov?.customDay ?? item.day,
      year: item.year,
      category: item.category,
      axis: item.axis ?? '',
      primaryDomain: item.primaryDomain ?? '',
      relatedDomains: item.relatedDomains ?? [],
      isHoliday: Boolean(item.isHoliday),
      description: ov?.customDescription ?? item.description ?? '',
      suggestedActivities: item.suggestedActivities ?? [],
      notes: ov?.notes ?? '',
      disabled: Boolean(ov?.disabled),
      source: 'bank',
      isModified: Boolean(ov),
    });
  }

  for (const custom of customs) {
    if (targetYear && custom.year && custom.year !== targetYear) continue;
    merged.push({
      id: custom.id,
      title: custom.title,
      month: custom.month,
      day: custom.day,
      year: custom.year,
      category: custom.category,
      axis: custom.axis ?? 'اختصاصی مدرسه',
      primaryDomain: custom.primaryDomain ?? '',
      relatedDomains: custom.relatedDomains ?? [],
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

export function getPeriodsForMonth(periods: OccasionPeriod[], month: number): OccasionPeriod[] {
  return periods.filter((p) => p.startMonth === month || p.endMonth === month);
}

export function getActivePeriodsForDay(
  periods: OccasionPeriod[],
  month: number,
  day: number
): OccasionPeriod[] {
  const target = month * 100 + day;
  return periods.filter((p) => {
    const start = p.startMonth * 100 + p.startDay;
    const end = p.endMonth * 100 + p.endDay;
    return target >= start && target <= end;
  });
}

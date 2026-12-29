import Dexie, { type Table } from 'dexie';
import type {
  Activity,
  AppSettings,
  ArchiveDocument,
  AwardRecord,
  BudgetTransaction,
  CampTrip,
  Classroom,
  CouncilPlanItem,
  CustomOccasion,
  GoodDeedEntry,
  HonorWallEntry,
  LeaguePointRecord,
  MinistryPriorityItem,
  MorningScheduleDay,
  OccasionBase,
  OccasionOverride,
  OccasionPeriod,
  PrayerRecord,
  ProgramTemplate,
  Student,
  StudentGroup,
  StudentRoleAssignment,
  Tournament,
} from '../types';

export interface KVEntry {
  key: string;
  value: unknown;
}

export class ParvareshYarDB extends Dexie {
  settings!: Table<AppSettings, string>;
  baseOccasions!: Table<OccasionBase, string>;
  occasionPeriods!: Table<OccasionPeriod, string>;
  occasionOverrides!: Table<OccasionOverride, string>;
  customOccasions!: Table<CustomOccasion, string>;
  classrooms!: Table<Classroom, string>;
  students!: Table<Student, string>;
  studentGroups!: Table<StudentGroup, string>;
  activities!: Table<Activity, string>;
  tournaments!: Table<Tournament, string>;
  camps!: Table<CampTrip, string>;
  prayerRecords!: Table<PrayerRecord, string>;
  awards!: Table<AwardRecord, string>;
  templates!: Table<ProgramTemplate, string>;
  budget!: Table<BudgetTransaction, string>;
  archiveDocs!: Table<ArchiveDocument, string>;
  ministryPriorities!: Table<MinistryPriorityItem, string>;
  councilPlan!: Table<CouncilPlanItem, string>;
  morningSchedule!: Table<MorningScheduleDay, string>;
  leaguePoints!: Table<LeaguePointRecord, string>;
  studentRoles!: Table<StudentRoleAssignment, string>;
  goodDeeds!: Table<GoodDeedEntry, string>;
  honorWall!: Table<HonorWallEntry, string>;
  kvStore!: Table<KVEntry, string>;

  constructor() {
    super('ParvareshYarOfflineDB');

    this.version(1).stores({
      settings: 'id',
      baseOccasions: 'id, month, day, category',
      occasionOverrides: 'id',
      customOccasions: 'id, month, day, year, category',
      classrooms: 'id, name, grade',
      students: 'id, fullName, classId',
      studentGroups: 'id, name, type',
      activities: 'id, date, status, category, priority, occasionId',
      tournaments: 'id, status, category, format, startDate',
      camps: 'id, date, status',
      prayerRecords: 'id, date',
      awards: 'id, date, studentId, category',
      templates: 'id, category',
      budget: 'id, date, type, category, relatedActivityId',
      archiveDocs: 'id, date, category',
      kvStore: 'key',
    });

    this.version(2).stores({
      settings: 'id',
      baseOccasions: 'id, month, day, year, category, primaryDomain',
      occasionPeriods: 'id, startMonth, endMonth, primaryDomain',
      occasionOverrides: 'id',
      customOccasions: 'id, month, day, year, category',
      classrooms: 'id, name, grade',
      students: 'id, fullName, classId',
      studentGroups: 'id, name, type',
      activities: 'id, date, status, category, priority, primaryDomain, occasionId',
      tournaments: 'id, status, category, format, startDate',
      camps: 'id, date, status',
      prayerRecords: 'id, date',
      awards: 'id, date, studentId, category',
      templates: 'id, category',
      budget: 'id, date, type, category, relatedActivityId',
      archiveDocs: 'id, date, category',
      ministryPriorities: 'id, area, status',
      councilPlan: 'id, monthNumber, done',
      morningSchedule: 'id, weekdayIndex',
      leaguePoints: 'id, classId, monthKey, date',
      studentRoles: 'id, active, monthLabel, studentId',
      goodDeeds: 'id, date, readInMorning',
      honorWall: 'id, date, badgeTitle, studentId',
      kvStore: 'key',
    });

    // Version 3: add the indexes used by the modules' createdAt sorting queries.
    // Dexie needs a new database version so existing installations receive these indexes.
    this.version(3).stores({
      settings: 'id',
      baseOccasions: 'id, month, day, year, category, primaryDomain',
      occasionPeriods: 'id, startMonth, endMonth, primaryDomain',
      occasionOverrides: 'id',
      customOccasions: 'id, month, day, year, category',
      classrooms: 'id, name, grade',
      students: 'id, fullName, classId',
      studentGroups: 'id, name, type',
      activities: 'id, date, status, category, priority, primaryDomain, occasionId',
      tournaments: 'id, status, category, format, startDate, createdAt',
      camps: 'id, date, status',
      prayerRecords: 'id, date',
      awards: 'id, date, studentId, category, createdAt',
      templates: 'id, category',
      budget: 'id, date, type, category, relatedActivityId',
      archiveDocs: 'id, date, category, createdAt',
      ministryPriorities: 'id, area, status',
      councilPlan: 'id, monthNumber, done',
      morningSchedule: 'id, weekdayIndex',
      leaguePoints: 'id, classId, monthKey, date',
      studentRoles: 'id, active, monthLabel, studentId',
      goodDeeds: 'id, date, readInMorning',
      honorWall: 'id, date, badgeTitle, studentId',
      kvStore: 'key',
    });

    // Version 4: index createdAt for all student engagement and participation feeds.
    // Existing installations upgrade automatically without deleting their records.
    this.version(4).stores({
      settings: 'id',
      baseOccasions: 'id, month, day, year, category, primaryDomain',
      occasionPeriods: 'id, startMonth, endMonth, primaryDomain',
      occasionOverrides: 'id',
      customOccasions: 'id, month, day, year, category',
      classrooms: 'id, name, grade',
      students: 'id, fullName, classId',
      studentGroups: 'id, name, type',
      activities: 'id, date, status, category, priority, primaryDomain, occasionId',
      tournaments: 'id, status, category, format, startDate, createdAt',
      camps: 'id, date, status',
      prayerRecords: 'id, date',
      awards: 'id, date, studentId, category, createdAt',
      templates: 'id, category',
      budget: 'id, date, type, category, relatedActivityId',
      archiveDocs: 'id, date, category, createdAt',
      ministryPriorities: 'id, area, status',
      councilPlan: 'id, monthNumber, done',
      morningSchedule: 'id, weekdayIndex',
      leaguePoints: 'id, classId, monthKey, date, createdAt',
      studentRoles: 'id, active, monthLabel, studentId, createdAt',
      goodDeeds: 'id, date, readInMorning, createdAt',
      honorWall: 'id, date, badgeTitle, studentId, createdAt',
      kvStore: 'key',
    });
  }
}

export const db = new ParvareshYarDB();

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  schoolName: 'دبستان رازی',
  deputyName: 'معاون پرورشی مدرسه',
  principalName: 'مدیریت محترم آموزشگاه',
  academicYear: '۱۴۰۵-۱۴۰۶',
  schoolType: 'ابتدایی',
  theme: 'light',
  autoSyncOnChange: false,
  occasionsBankVersion: '1405-1406.2.0',
  backupReminderDays: 7,
  initialized: false,
};

export async function getOrCreateSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('default');
  if (existing) return existing;
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function requestPersistentStorage(): Promise<{
  supported: boolean;
  persisted: boolean;
  usageMB: number;
  quotaMB: number;
}> {
  if (!navigator.storage) {
    return { supported: false, persisted: false, usageMB: 0, quotaMB: 0 };
  }
  let persisted = false;
  try {
    persisted = (await navigator.storage.persisted?.()) ?? false;
    if (!persisted && navigator.storage.persist) {
      persisted = await navigator.storage.persist();
    }
  } catch {
    persisted = false;
  }

  let usageMB = 0;
  let quotaMB = 0;
  try {
    const estimate = await navigator.storage.estimate?.();
    if (estimate?.usage) usageMB = Number((estimate.usage / (1024 * 1024)).toFixed(2));
    if (estimate?.quota) quotaMB = Number((estimate.quota / (1024 * 1024)).toFixed(1));
  } catch {
    // ignore estimate failure
  }
  return { supported: true, persisted, usageMB, quotaMB };
}

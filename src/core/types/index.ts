export type ThemeMode = 'light' | 'dark';

export type EducationalDomain =
  | 'اعتقادی، عبادی و اخلاقی'
  | 'اجتماعی و سیاسی'
  | 'زیستی و بدنی'
  | 'زیبایی‌شناختی و هنری'
  | 'علمی و فناورانه'
  | 'اقتصادی و حرفه‌ای';

export type ActivityRecurrence = 'once' | 'daily' | 'weekly' | 'monthly' | 'seasonal' | 'yearly';

export interface AppSettings {
  id: string; // 'default'
  schoolName: string;
  deputyName: string;
  principalName: string;
  academicYear: string;
  schoolType: string;
  theme: ThemeMode;
  lastBackupAt?: string;
  lastLocalSyncAt?: string;
  autoSyncOnChange: boolean;
  occasionsBankVersion: string;
  backupReminderDays: number;
  lastSeenVersion?: string;
  initialized: boolean;
}

export type OccasionCategory = 'national' | 'religious' | 'cultural' | 'educational' | 'school' | 'custom';

export interface OccasionBase {
  id: string;
  title: string;
  month: number; // 1..12 Jalali
  day: number;   // 1..31 Jalali
  year?: number; // optional: set for lunar events specific to 1405 or 1406
  category: OccasionCategory;
  axis?: string; // محور
  primaryDomain?: string; // ساحت اصلی
  relatedDomains?: string[]; // ساحت‌های مرتبط
  isHoliday?: boolean;
  description?: string;
  suggestedActivities?: string[];
}

export interface OccasionPeriod {
  id: string;
  rangeLabel: string;
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
  title: string;
  axis: string;
  primaryDomain: string;
  relatedDomains: string[];
}

export interface OccasionOverride {
  id: string; // matches OccasionBase.id
  disabled?: boolean;
  customTitle?: string;
  customDescription?: string;
  customMonth?: number;
  customDay?: number;
  notes?: string;
  updatedAt: string;
}

export interface CustomOccasion extends OccasionBase {
  notes?: string;
  createdAt: string;
}

export interface MergedOccasion {
  id: string;
  title: string;
  month: number;
  day: number;
  year?: number;
  category: OccasionCategory;
  axis: string;
  primaryDomain: string;
  relatedDomains: string[];
  isHoliday: boolean;
  description: string;
  suggestedActivities: string[];
  notes: string;
  disabled: boolean;
  source: 'bank' | 'custom';
  isModified: boolean;
}

export interface OccasionBankFile {
  bankVersion: string;
  updatedAt: string;
  description?: string;
  occasions: OccasionBase[];
  periods?: OccasionPeriod[];
}

export interface Classroom {
  id: string;
  name: string;
  grade: string;
  advisor?: string;
  createdAt: string;
}

export interface Student {
  id: string;
  fullName: string;
  classId: string;
  code?: string;
  talents: string[];
  groupIds: string[];
  notes?: string;
  createdAt: string;
}

export type GroupRoleType =
  | 'council'
  | 'basij'
  | 'pishtazan'
  | 'red_crescent'
  | 'islamic_assoc'
  | 'heyat'
  | 'jihadi'
  | 'quran'
  | 'sport'
  | 'cultural'
  | 'other';

export interface StudentGroup {
  id: string;
  name: string;
  type: GroupRoleType;
  description?: string;
  leaderStudentId?: string;
  createdAt: string;
}

export type ActivityCategory =
  | 'morning'      // مراسم صبحگاه
  | 'celebration'  // جشن و مناسبت
  | 'camp'         // اردو و بازدید
  | 'prayer'       // نماز جماعت
  | 'quran'        // برنامه‌های قرآنی و مذهبی
  | 'exhibition'   // نمایشگاه و کتابخوانی
  | 'meeting'      // جلسات و شورا
  | 'competition'  // مسابقه
  | 'cultural'     // فرهنگی و هنری
  | 'sport'        // ورزش و سلامت
  | 'social'       // اجتماعی و جهادی
  | 'skills'       // مهارت‌های زندگی
  | 'admin';       // امور مدیریتی و مستندسازی

export type ActivityStatus = 'planned' | 'in_progress' | 'done' | 'cancelled';
export type ActivityPriority = 'low' | 'medium' | 'high';

export interface ActivitySubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Activity {
  id: string;
  title: string;
  category: ActivityCategory;
  primaryDomain?: string; // ساحت اصلی سند تحول بنیادین
  organization?: string;  // تشکل مرتبط
  recurrence?: ActivityRecurrence;
  date: string; // Jalali YYYY/MM/DD
  time?: string;
  status: ActivityStatus;
  priority: ActivityPriority;
  responsible?: string;
  occasionId?: string;
  tournamentId?: string;
  description?: string;
  notes?: string;
  subtasks: ActivitySubtask[];
  participantStudentIds: string[];
  reminderEnabled?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TournamentFormat =
  | 'knockout'
  | 'double_elimination'
  | 'league'
  | 'group_knockout'
  | 'swiss'
  | 'scoring';

export type TournamentCategory = 'sport' | 'quran' | 'cultural' | 'art' | 'scientific';
export type TournamentStatus = 'draft' | 'active' | 'completed';

export type MatchStage =
  | 'knockout'
  | 'third_place'
  | 'winners'
  | 'losers'
  | 'grand_final'
  | 'league'
  | 'group'
  | 'swiss';

export interface TournamentParticipant {
  id: string;
  name: string;
  studentId?: string;
  classLabel?: string;
  members?: string[];
  seed?: number;
}

export interface TournamentGroup {
  id: string;
  name: string; // e.g. 'گروه A'
  participantIds: string[];
}

export interface MatchItem {
  id: string;
  stage?: MatchStage;
  groupName?: string;
  round: number;
  matchIndex: number;
  participantAId: string | null;
  participantBId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
  loserId?: string | null;
  isBye?: boolean;
  isDeadBye?: boolean;
  scheduledDate?: string;
  notes?: string;
}

export interface ScoreEntry {
  participantId: string;
  score: number;
  judgeNote?: string;
}

export interface Tournament {
  id: string;
  title: string;
  category: TournamentCategory;
  format: TournamentFormat;
  status: TournamentStatus;
  startDate: string;
  endDate?: string;
  description?: string;
  isTeamBased: boolean;
  doubleRoundRobin?: boolean; // رفت و برگشت برای لیگ
  includeThirdPlace?: boolean; // بازی رده‌بندی سوم و چهارم برای تک‌حذفی
  groupCount?: number; // ۲ یا ۴ گروه برای گروهی + حذفی
  totalSwissRounds?: number; // تعداد دور برای سیستم سوئیسی
  currentSwissRound?: number;
  groups?: TournamentGroup[];
  participants: TournamentParticipant[];
  matches: MatchItem[];
  scores: ScoreEntry[];
  championId?: string | null;
  runnerUpId?: string | null;
  thirdPlaceId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SwissStandingRow {
  participantId: string;
  name: string;
  classLabel?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number; // Win=1, Draw=0.5, Loss=0
  buchholz: number; // Sum of opponents' points
  hadBye: boolean;
}

export interface StandingRow {
  participantId: string;
  name: string;
  classLabel?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export interface CampChecklistItem {
  id: string;
  title: string;
  done: boolean;
}

export interface CampParticipant {
  studentId: string;
  studentName: string;
  classLabel: string;
  consentReceived: boolean;
  feePaid: boolean;
  attended: boolean;
}

export interface CampTrip {
  id: string;
  title: string;
  destination: string;
  date: string;
  supervisor: string;
  status: 'planning' | 'ready' | 'completed' | 'cancelled';
  estimatedCostPerStudent: number;
  checklist: CampChecklistItem[];
  participants: CampParticipant[];
  notes?: string;
  createdAt: string;
}

export interface PrayerRecord {
  id: string;
  date: string;
  imamName: string;
  muezzinStudentId?: string;
  muezzinName?: string;
  attendeeCount: number;
  topic?: string;
  notes?: string;
  createdAt: string;
}

export interface AwardRecord {
  id: string;
  title: string;
  recipientName: string;
  studentId?: string;
  classLabel?: string;
  reason: string;
  date: string;
  category: 'sport' | 'quran' | 'cultural' | 'academic' | 'ethics';
  rankLabel?: string;
  certificateTheme: 'emerald' | 'gold' | 'navy';
  createdAt: string;
}

export interface ProgramTemplate {
  id: string;
  title: string;
  category: ActivityCategory;
  primaryDomain?: string;
  description: string;
  steps: string[];
  estimatedDuration: string;
  tags: string[];
  isCustom?: boolean;
  isFeatured?: boolean;
}

export interface BudgetTransaction {
  id: string;
  title: string;
  type: 'income' | 'expense';
  amount: number;
  date: string;
  category: string;
  relatedActivityId?: string;
  receiptNote?: string;
  createdAt: string;
}

export interface ArchiveDocument {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  category: 'photo' | 'letter' | 'report' | 'poster' | 'other';
  date: string;
  relatedModule?: string;
  notes?: string;
  createdAt: string;
}

/* ===== V2 NEW DOMAIN TYPES ===== */

export type PriorityStatus = 'not_started' | 'in_progress' | 'completed';

export interface MinistryPriorityItem {
  id: string;
  area: string;
  title: string;
  minimumTarget: string;
  status: PriorityStatus;
  notes: string;
  updatedAt?: string;
}

export interface CouncilPlanItem {
  id: string;
  monthName: string;
  monthNumber: number;
  title: string;
  description: string;
  primaryDomain: string;
  done: boolean;
  notes: string;
}

export interface MorningScheduleDay {
  id: string;
  weekdayIndex: number; // 0=شنبه .. 4=چهارشنبه
  dayName: string;
  theme: string;
  suggestedContent: string;
  hostStudentName: string;
  notes: string;
}

export interface LeaguePointRecord {
  id: string;
  classId: string;
  className: string;
  criterion: string;
  points: number;
  date: string; // Jalali YYYY/MM/DD
  monthKey: string; // YYYY/MM
  note?: string;
  createdAt: string;
}

export interface StudentRoleAssignment {
  id: string;
  roleTitle: string;
  studentId?: string;
  studentName: string;
  classLabel: string;
  monthLabel: string;
  active: boolean;
  notes?: string;
  createdAt: string;
}

export interface GoodDeedEntry {
  id: string;
  text: string;
  studentName?: string;
  classLabel?: string;
  isAnonymous: boolean;
  date: string;
  readInMorning: boolean;
  createdAt: string;
}

export interface HonorWallEntry {
  id: string;
  badgeTitle: string; // e.g. 'بهترین کمک به دوست'
  studentId?: string;
  studentName: string;
  classLabel: string;
  reason: string;
  date: string;
  createdAt: string;
}

export interface BackupPayload {
  app: 'parvareshyar';
  schemaVersion: number;
  exportedAt: string;
  jalaliDate: string;
  checksum: string;
  counts: Record<string, number>;
  data: {
    settings: AppSettings[];
    baseOccasions: OccasionBase[];
    occasionPeriods?: OccasionPeriod[];
    occasionOverrides: OccasionOverride[];
    customOccasions: CustomOccasion[];
    classrooms: Classroom[];
    students: Student[];
    studentGroups: StudentGroup[];
    activities: Activity[];
    tournaments: Tournament[];
    camps: CampTrip[];
    prayerRecords: PrayerRecord[];
    awards: AwardRecord[];
    templates: ProgramTemplate[];
    budget: BudgetTransaction[];
    archiveDocs: ArchiveDocument[];
    ministryPriorities?: MinistryPriorityItem[];
    councilPlan?: CouncilPlanItem[];
    morningSchedule?: MorningScheduleDay[];
    leaguePoints?: LeaguePointRecord[];
    studentRoles?: StudentRoleAssignment[];
    goodDeeds?: GoodDeedEntry[];
    honorWall?: HonorWallEntry[];
  };
}

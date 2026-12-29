export type ThemeMode = 'light' | 'dark';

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
  initialized: boolean;
}

export type OccasionCategory = 'national' | 'religious' | 'cultural' | 'educational' | 'school' | 'custom';

export interface OccasionBase {
  id: string;
  title: string;
  month: number; // 1..12 Jalali
  day: number;   // 1..31 Jalali
  category: OccasionCategory;
  isHoliday?: boolean;
  description?: string;
  suggestedActivities?: string[];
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
  year?: number; // optional: if set, occurs only in that Jalali year; otherwise recurring yearly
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
}

export interface Classroom {
  id: string;
  name: string;   // e.g. 'هفتم ۱'
  grade: string;  // e.g. 'پایه هفتم'
  advisor?: string;
  createdAt: string;
}

export interface Student {
  id: string;
  fullName: string;
  classId: string;
  code?: string; // minimal optional identifier (no sensitive personal info required)
  talents: string[]; // e.g. ['قرآن', 'فوتسال', 'خوشنویسی']
  groupIds: string[];
  notes?: string;
  createdAt: string;
}

export type GroupRoleType = 'council' | 'quran' | 'sport' | 'cultural' | 'basij' | 'other';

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
  | 'quran'        // برنامه‌های قرآنی
  | 'exhibition'   // نمایشگاه
  | 'meeting'      // جلسات و شورا
  | 'competition'  // مسابقه
  | 'cultural';    // فعالیت فرهنگی و هنری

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

export type TournamentFormat = 'knockout' | 'league' | 'scoring';
export type TournamentCategory = 'sport' | 'quran' | 'cultural' | 'art' | 'scientific';
export type TournamentStatus = 'draft' | 'active' | 'completed';

export interface TournamentParticipant {
  id: string;
  name: string;
  studentId?: string;
  classLabel?: string;
  members?: string[]; // for team entries
  seed?: number;
}

export interface MatchItem {
  id: string;
  round: number; // 1-based
  matchIndex: number;
  participantAId: string | null;
  participantBId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
  isBye?: boolean;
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
  startDate: string; // Jalali YYYY/MM/DD
  endDate?: string;
  description?: string;
  isTeamBased: boolean;
  participants: TournamentParticipant[];
  matches: MatchItem[];
  scores: ScoreEntry[]; // used for 'scoring' format
  championId?: string | null;
  createdAt: string;
  updatedAt: string;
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
  date: string; // Jalali YYYY/MM/DD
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
  date: string; // Jalali YYYY/MM/DD
  imamName: string;
  muezzinStudentId?: string;
  muezzinName?: string;
  attendeeCount: number;
  topic?: string; // موضوع احکام یا سخنرانی کوتاه بین دو نماز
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
  date: string; // Jalali YYYY/MM/DD
  category: 'sport' | 'quran' | 'cultural' | 'academic' | 'ethics';
  rankLabel?: string; // e.g. 'رتبه اول'
  certificateTheme: 'emerald' | 'gold' | 'navy';
  createdAt: string;
}

export interface ProgramTemplate {
  id: string;
  title: string;
  category: ActivityCategory;
  description: string;
  steps: string[];
  estimatedDuration: string;
  tags: string[];
  isCustom?: boolean;
}

export interface BudgetTransaction {
  id: string;
  title: string;
  type: 'income' | 'expense';
  amount: number; // Toman
  date: string; // Jalali YYYY/MM/DD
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
  dataUrl: string; // Compressed Base64/DataURL for offline portability in backups
  category: 'photo' | 'letter' | 'report' | 'poster' | 'other';
  date: string; // Jalali YYYY/MM/DD
  relatedModule?: string;
  notes?: string;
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
  };
}

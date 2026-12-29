import { db } from './database';
import { getTodayJalali, getTodayJalaliString, JALALI_MONTHS } from '../jalali/jalali';
import {
  CREATIVE_IDEA_TEMPLATES,
  DEFAULT_COUNCIL_PLAN,
  DEFAULT_MINISTRY_PRIORITIES,
  DEFAULT_MORNING_SCHEDULE,
} from '../data/parvareshCatalog';
import type {
  Activity,
  AwardRecord,
  BudgetTransaction,
  CampTrip,
  Classroom,
  GoodDeedEntry,
  HonorWallEntry,
  LeaguePointRecord,
  PrayerRecord,
  ProgramTemplate,
  Student,
  StudentGroup,
  StudentRoleAssignment,
  Tournament,
} from '../types';

export const BUILTIN_TEMPLATES: ProgramTemplate[] = [
  ...CREATIVE_IDEA_TEMPLATES,
  {
    id: 'tpl-opening',
    title: 'جشن بازگشایی مدارس و زنگ مهر',
    category: 'celebration',
    primaryDomain: 'اجتماعی و سیاسی',
    description: 'قالب استاندارد اجرای مراسم اول مهر با استقبال از دانش‌آموزان جدیدالورود',
    estimatedDuration: '۹۰ دقیقه',
    tags: ['مهر', 'بازگشایی', 'مراسم'],
    steps: [
      'آماده‌سازی سیستم صوتی، پرچم و آذین‌بندی حیاط مدرسه',
      'تهیه قرآن، رحل، گلاب و سینی هدیه برای عبور از زیر قرآن',
      'هماهنگی مجری دانش‌آموزی و قاری قرآن مراسم',
      'دعوت از سخنران / نماینده انجمن اولیا و مربیان',
      'عکاسی مستند برای آرشیو و کانال اطلاع‌رسانی مدرسه',
    ],
  },
  {
    id: 'tpl-quran-mahfel',
    title: 'محفل انس با قرآن و مرحله آموزشگاهی مسابقات',
    category: 'quran',
    primaryDomain: 'اعتقادی، عبادی و اخلاقی',
    description: 'برگزاری مسابقات قرائت، حفظ، اذان و احکام ویژه دانش‌آموزان',
    estimatedDuration: '۲ روز',
    tags: ['قرآن', 'نماز', 'مذهبی'],
    steps: [
      'شناسایی دانش‌آموزان مستعد از طریق فرم ثبت‌نام کلاسی',
      'دعوت از داوران قرآنی و آماده‌سازی فرم‌های امتیازدهی',
      'برگزاری رقابت در نمازخانه با صوت مناسب',
      'صدور لوح تقدیر برای نفرات اول تا سوم و ارسال اسامی به منطقه',
    ],
  },
  {
    id: 'tpl-council-election',
    title: 'انتخابات شورای دانش‌آموزی',
    category: 'meeting',
    primaryDomain: 'اجتماعی و سیاسی',
    description: 'فرآیند کامل ثبت‌نام کاندیداها، تبلیغات سالم، رأی‌گیری و تشکیل کمیته‌ها',
    estimatedDuration: '۱۰ روز',
    tags: ['شورا', 'مهر و آبان', 'مشارکت'],
    steps: [
      'معرفی اهداف و وظایف شورای دانش‌آموزی به کلاس‌ها',
      'تشکیل ستاد اجرایی، ثبت‌نام نامزدها و تعیین بازه تبلیغات سالم',
      'آماده‌سازی صندوق رأی، تعرفه‌ها و محل اخذ رأی',
      'شمارش آرا، اعلام نتایج، صدور احکام و تشکیل اولین جلسه شورا',
    ],
  },
  {
    id: 'tpl-field-trip',
    title: 'اردوی علمی و تفریحی یک‌روزه',
    category: 'camp',
    primaryDomain: 'علمی و فناورانه',
    description: 'چک‌لیست استاندارد ایمنی، رضایت‌نامه و اجرای اردوی برون‌مدرسه‌ای',
    estimatedDuration: '۱ روز',
    tags: ['اردو', 'ایمنی', 'بازدید'],
    steps: [
      'دریافت مجوز اداری اردو و هماهنگی وسیله نقلیه استاندارد',
      'توزیع و جمع‌آوری رضایت‌نامه کتبی اولیا',
      'تعیین سرپرستان، جعبه کمک‌های اولیه و لیست حضور و غیاب',
      'اجرای برنامه‌های فرهنگی در اردو و ثبت گزارش نهایی',
    ],
  },
];

export async function ensureBuiltinTemplates(): Promise<void> {
  const existing = await db.templates.toArray();
  const existingIds = new Set(existing.map((t) => t.id));
  const missing = BUILTIN_TEMPLATES.filter((t) => !existingIds.has(t.id));
  if (missing.length > 0) {
    await db.templates.bulkPut(missing);
  }
}

export async function ensureStrategicDefaults(): Promise<void> {
  const [prioCount, councilCount, morningCount] = await Promise.all([
    db.ministryPriorities.count(),
    db.councilPlan.count(),
    db.morningSchedule.count(),
  ]);

  if (prioCount === 0) {
    await db.ministryPriorities.bulkPut(DEFAULT_MINISTRY_PRIORITIES);
  }
  if (councilCount === 0) {
    await db.councilPlan.bulkPut(DEFAULT_COUNCIL_PLAN);
  }
  if (morningCount === 0) {
    await db.morningSchedule.bulkPut(DEFAULT_MORNING_SCHEDULE);
  }
}

export async function loadDemoData(): Promise<void> {
  const today = getTodayJalaliString();
  const todayObj = getTodayJalali();
  const monthKey = `${todayObj.jy}/${String(todayObj.jm).padStart(2, '0')}`;
  const monthLabel = `${JALALI_MONTHS[todayObj.jm - 1]} ${todayObj.jy}`;
  const now = new Date().toISOString();

  const classes: Classroom[] = [
    { id: 'cls-401', name: 'چهارم ۱ (ابوعلی سینا)', grade: 'پایه چهارم', advisor: 'آقای رضایی', createdAt: now },
    { id: 'cls-501', name: 'پنجم ۱ (رازی)', grade: 'پایه پنجم', advisor: 'آقای کریمی', createdAt: now },
    { id: 'cls-601', name: 'ششم ۱ (فردوسی)', grade: 'پایه ششم', advisor: 'آقای محمدی', createdAt: now },
  ];

  const groups: StudentGroup[] = [
    { id: 'grp-council', name: 'شورای دانش‌آموزی', type: 'council', description: 'اعضای منتخب شورای دانش‌آموزی مدرسه', createdAt: now },
    { id: 'grp-quran', name: 'یاران نماز و قاریان', type: 'quran', description: 'اجرای تلاوت صبحگاه، اذان و نظم نماز جماعت', createdAt: now },
    { id: 'grp-pishtazan', name: 'پیشتازان و خبرنگار پانا', type: 'pishtazan', description: 'سازمان دانش‌آموزی، عکاسی و مستندسازی رویدادها', createdAt: now },
  ];

  const students: Student[] = [
    { id: 'stu-1', fullName: 'امیرحسین احمدی', classId: 'cls-601', code: '6011', talents: ['فوتسال', 'اجرا'], groupIds: ['grp-council'], createdAt: now },
    { id: 'stu-2', fullName: 'محمدمهدی رضوی', classId: 'cls-601', code: '6012', talents: ['قرائت قرآن', 'اذان'], groupIds: ['grp-quran'], createdAt: now },
    { id: 'stu-3', fullName: 'علیرضا صادقی', classId: 'cls-501', code: '5011', talents: ['تنیس روی میز', 'عکاسی'], groupIds: ['grp-pishtazan'], createdAt: now },
    { id: 'stu-4', fullName: 'پارسا جعفری', classId: 'cls-501', code: '5012', talents: ['شطرنج', 'خوشنویسی'], groupIds: ['grp-council'], createdAt: now },
    { id: 'stu-5', fullName: 'طاها حسینی', classId: 'cls-401', code: '4011', talents: ['فوتسال', 'سرود'], groupIds: ['grp-quran'], createdAt: now },
    { id: 'stu-6', fullName: 'یاسین موسوی', classId: 'cls-401', code: '4012', talents: ['نقاشی', 'داستان‌نویسی'], groupIds: ['grp-pishtazan'], createdAt: now },
    { id: 'stu-7', fullName: 'سجاد نوری', classId: 'cls-601', code: '6013', talents: ['تنیس روی میز', 'رباتیک'], groupIds: [], createdAt: now },
    { id: 'stu-8', fullName: 'مانی شریفی', classId: 'cls-501', code: '5013', talents: ['شطرنج', 'شعرخوانی'], groupIds: ['grp-council'], createdAt: now },
  ];

  const activities: Activity[] = [
    {
      id: 'act-demo-1',
      title: 'باشگاه کتاب‌خوانی «۱۰ دقیقه با کتاب» و نمایشگاه کتاب',
      category: 'exhibition',
      primaryDomain: 'علمی و فناورانه',
      organization: 'شورای دانش‌آموزی',
      recurrence: 'weekly',
      date: today,
      time: '09:30',
      status: 'in_progress',
      priority: 'high',
      responsible: 'معاون پرورشی و شورای دانش‌آموزی',
      description: 'برپایی غرفه مبادله کتاب دانش‌آموزی و نشست معرفی کتاب با پاسپورت کتاب‌خوانی',
      subtasks: [
        { id: 'st-1', title: 'اطلاع‌رسانی در کلاس‌ها و توزیع پاسپورت کتاب‌خوانی', done: true },
        { id: 'st-2', title: 'چیدمان میزها در سالن اجتماعات', done: true },
        { id: 'st-3', title: 'ثبت اسامی کتاب‌خوان‌های برتر ماه در دیوار افتخار', done: false },
      ],
      participantStudentIds: ['stu-1', 'stu-4', 'stu-6'],
      reminderEnabled: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'act-demo-2',
      title: 'مراسم صبحگاه ویژه و تقدیر از یاران نماز و برگزیدگان قرآنی',
      category: 'morning',
      primaryDomain: 'اعتقادی، عبادی و اخلاقی',
      organization: 'هیئت مذهبی مدرسه',
      recurrence: 'daily',
      date: today,
      time: '07:45',
      status: 'planned',
      priority: 'medium',
      responsible: 'یاران نماز و کمیته قرآن',
      description: 'تلاوت مجلسی، اجرای سرود همگانی و اهدای لوح تقدیر نفرات برتر مرحله آموزشگاهی',
      subtasks: [
        { id: 'st-4', title: 'چاپ لوح‌های تقدیر و آماده‌سازی جوایز', done: false },
        { id: 'st-5', title: 'تست میکروفون و سیستم صوتی حیاط', done: true },
      ],
      participantStudentIds: ['stu-2', 'stu-5'],
      reminderEnabled: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const tournaments: Tournament[] = [
    {
      id: 'trn-demo-1',
      title: 'جام تنیس روی میز دهه فجر',
      category: 'sport',
      format: 'knockout',
      status: 'active',
      startDate: today,
      description: 'مسابقات حذفی انفرادی تنیس روی میز بین نمایندگان کلاس‌ها',
      isTeamBased: false,
      participants: [
        { id: 'p1', name: 'امیرحسین احمدی', studentId: 'stu-1', classLabel: 'ششم ۱' },
        { id: 'p2', name: 'علیرضا صادقی', studentId: 'stu-3', classLabel: 'پنجم ۱' },
        { id: 'p3', name: 'پارسا جعفری', studentId: 'stu-4', classLabel: 'پنجم ۱' },
        { id: 'p4', name: 'سجاد نوری', studentId: 'stu-7', classLabel: 'ششم ۱' },
      ],
      matches: [
        { id: 'm-1-0', round: 1, matchIndex: 0, participantAId: 'p1', participantBId: 'p2', scoreA: 2, scoreB: 1, winnerId: 'p1' },
        { id: 'm-1-1', round: 1, matchIndex: 1, participantAId: 'p3', participantBId: 'p4', scoreA: 0, scoreB: 2, winnerId: 'p4' },
        { id: 'm-2-0', round: 2, matchIndex: 0, participantAId: 'p1', participantBId: 'p4', scoreA: null, scoreB: null, winnerId: null },
      ],
      scores: [],
      championId: null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const camps: CampTrip[] = [
    {
      id: 'cmp-demo-1',
      title: 'بازدید علمی از موزه علوم و فناوری',
      destination: 'موزه علوم و فناوری شهر',
      date: today,
      supervisor: 'معاون پرورشی و دبیر علوم',
      status: 'planning',
      estimatedCostPerStudent: 150000,
      checklist: [
        { id: 'c1', title: 'اخذ مجوز اداره آموزش و پرورش', done: true },
        { id: 'c2', title: 'هماهنگی اتوبوس استاندارد', done: true },
        { id: 'c3', title: 'تکمیل رضایت‌نامه اولیا', done: false },
      ],
      participants: [
        { studentId: 'stu-1', studentName: 'امیرحسین احمدی', classLabel: 'ششم ۱', consentReceived: true, feePaid: true, attended: false },
        { studentId: 'stu-3', studentName: 'علیرضا صادقی', classLabel: 'پنجم ۱', consentReceived: true, feePaid: false, attended: false },
        { studentId: 'stu-4', studentName: 'پارسا جعفری', classLabel: 'پنجم ۱', consentReceived: false, feePaid: false, attended: false },
      ],
      createdAt: now,
    },
  ];

  const prayers: PrayerRecord[] = [
    {
      id: 'pry-demo-1',
      date: today,
      imamName: 'حجت‌الاسلام حسینی',
      muezzinStudentId: 'stu-2',
      muezzinName: 'محمدمهدی رضوی',
      attendeeCount: 84,
      topic: 'آداب معاشرت و احترام به والدین',
      createdAt: now,
    },
  ];

  const awards: AwardRecord[] = [
    {
      id: 'awd-demo-1',
      title: 'رتبه اول قرائت تحقیق مرحله آموزشگاهی',
      recipientName: 'محمدمهدی رضوی',
      studentId: 'stu-2',
      classLabel: 'ششم ۱ (فردوسی)',
      reason: 'کسب رتبه اول در مسابقات قرآن، عترت و نماز مرحله آموزشگاهی سال تحصیلی جاری',
      date: today,
      category: 'quran',
      rankLabel: 'رتبه اول',
      certificateTheme: 'emerald',
      createdAt: now,
    },
  ];

  const budget: BudgetTransaction[] = [
    { id: 'bdg-1', title: 'سرانه پرورشی نوبت اول', type: 'income', amount: 8500000, date: today, category: 'اعتبار مدرسه', createdAt: now },
    { id: 'bdg-2', title: 'خرید کتاب و جوایز هفته کتاب', type: 'expense', amount: 2400000, date: today, category: 'جوایز و هدایا', relatedActivityId: 'act-demo-1', createdAt: now },
    { id: 'bdg-3', title: 'تزئینات و چاپ بنر مراسم', type: 'expense', amount: 1150000, date: today, category: 'تبلیغات و فضاسازی', createdAt: now },
  ];

  const leaguePoints: LeaguePointRecord[] = [
    { id: 'lgp-1', classId: 'cls-501', className: 'پنجم ۱ (رازی)', criterion: 'حضور فعال در نماز', points: 5, date: today, monthKey, createdAt: now },
    { id: 'lgp-2', classId: 'cls-501', className: 'پنجم ۱ (رازی)', criterion: 'کتاب‌خوانی', points: 5, date: today, monthKey, createdAt: now },
    { id: 'lgp-3', classId: 'cls-601', className: 'ششم ۱ (فردوسی)', criterion: 'نظم کلاس', points: 5, date: today, monthKey, createdAt: now },
    { id: 'lgp-4', classId: 'cls-601', className: 'ششم ۱ (فردوسی)', criterion: 'شرکت در مسابقات', points: 3, date: today, monthKey, createdAt: now },
    { id: 'lgp-5', classId: 'cls-401', className: 'چهارم ۱ (ابوعلی سینا)', criterion: 'همکاری و کمک به دیگران', points: 5, date: today, monthKey, createdAt: now },
  ];

  const studentRoles: StudentRoleAssignment[] = [
    { id: 'rol-1', roleTitle: 'مسئول نماز (یار نماز)', studentId: 'stu-2', studentName: 'محمدمهدی رضوی', classLabel: 'ششم ۱ (فردوسی)', monthLabel, active: true, createdAt: now },
    { id: 'rol-2', roleTitle: 'خبرنگار کلاس (پانا)', studentId: 'stu-3', studentName: 'علیرضا صادقی', classLabel: 'پنجم ۱ (رازی)', monthLabel, active: true, createdAt: now },
    { id: 'rol-3', roleTitle: 'مسئول کتابخانه', studentId: 'stu-4', studentName: 'پارسا جعفری', classLabel: 'پنجم ۱ (رازی)', monthLabel, active: true, createdAt: now },
  ];

  const goodDeeds: GoodDeedEntry[] = [
    { id: 'gd-1', text: 'طاها در زنگ تفریح به دوست کلاس اولی‌اش کمک کرد تا کیفش را مرتب کند و او را به بازی راه داد.', studentName: 'طاها حسینی', classLabel: 'چهارم ۱ (ابوعلی سینا)', isAnonymous: false, date: today, readInMorning: false, createdAt: now },
    { id: 'gd-2', text: 'یکی از بچه‌های پنجم بدون اینکه کسی ببیند کاغذهای حیاط را جمع کرد.', isAnonymous: true, date: today, readInMorning: true, createdAt: now },
  ];

  const honorWall: HonorWallEntry[] = [
    { id: 'hnr-1', badgeTitle: 'بهترین کتاب‌خوان', studentId: 'stu-4', studentName: 'پارسا جعفری', classLabel: 'پنجم ۱ (رازی)', reason: 'معرفی جذاب ۳ کتاب در باشگاه ۱۰ دقیقه با کتاب', date: today, createdAt: now },
    { id: 'hnr-2', badgeTitle: 'فعال قرآنی', studentId: 'stu-2', studentName: 'محمدمهدی رضوی', classLabel: 'ششم ۱ (فردوسی)', reason: 'همکاری منظم به‌عنوان یار نماز و مؤذن مدرسه', date: today, createdAt: now },
  ];

  await db.transaction(
    'rw',
    [
      db.classrooms, db.studentGroups, db.students, db.activities, db.tournaments,
      db.camps, db.prayerRecords, db.awards, db.budget, db.templates,
      db.leaguePoints, db.studentRoles, db.goodDeeds, db.honorWall,
    ],
    async () => {
      await db.classrooms.bulkPut(classes);
      await db.studentGroups.bulkPut(groups);
      await db.students.bulkPut(students);
      await db.activities.bulkPut(activities);
      await db.tournaments.bulkPut(tournaments);
      await db.camps.bulkPut(camps);
      await db.prayerRecords.bulkPut(prayers);
      await db.awards.bulkPut(awards);
      await db.budget.bulkPut(budget);
      await db.templates.bulkPut(BUILTIN_TEMPLATES);
      await db.leaguePoints.bulkPut(leaguePoints);
      await db.studentRoles.bulkPut(studentRoles);
      await db.goodDeeds.bulkPut(goodDeeds);
      await db.honorWall.bulkPut(honorWall);
    }
  );
}

export async function clearAllUserData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.classrooms, db.studentGroups, db.students, db.activities, db.tournaments,
      db.camps, db.prayerRecords, db.awards, db.budget, db.archiveDocs,
      db.customOccasions, db.occasionOverrides, db.leaguePoints,
      db.studentRoles, db.goodDeeds, db.honorWall,
    ],
    async () => {
      await Promise.all([
        db.classrooms.clear(),
        db.studentGroups.clear(),
        db.students.clear(),
        db.activities.clear(),
        db.tournaments.clear(),
        db.camps.clear(),
        db.prayerRecords.clear(),
        db.awards.clear(),
        db.budget.clear(),
        db.archiveDocs.clear(),
        db.customOccasions.clear(),
        db.occasionOverrides.clear(),
        db.leaguePoints.clear(),
        db.studentRoles.clear(),
        db.goodDeeds.clear(),
        db.honorWall.clear(),
      ]);
    }
  );
}

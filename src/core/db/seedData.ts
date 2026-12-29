import { db } from './database';
import { getTodayJalaliString } from '../jalali/jalali';
import type {
  Activity,
  AwardRecord,
  BudgetTransaction,
  CampTrip,
  Classroom,
  PrayerRecord,
  ProgramTemplate,
  Student,
  StudentGroup,
  Tournament,
} from '../types';

export const BUILTIN_TEMPLATES: ProgramTemplate[] = [
  {
    id: 'tpl-opening',
    title: 'جشن بازگشایی مدارس و زنگ مهر',
    category: 'celebration',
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
    id: 'tpl-book-week',
    title: 'جشنواره هفته کتاب و مبادله کتاب',
    category: 'exhibition',
    description: 'ترویج فرهنگ مطالعه با ایستگاه امانت و مبادله کتاب بین دانش‌آموزان',
    estimatedDuration: 'یک هفته',
    tags: ['کتاب', 'آبان', 'نمایشگاه'],
    steps: [
      'اطلاع‌رسانی و جمع‌آوری کتاب‌های اهدایی یا امانی دانش‌آموزان',
      'چیدمان میز نمایشگاه با همکاری اعضای شورای دانش‌آموزی',
      'برگزاری مسابقه خلاصه‌نویسی و معرفی کتاب ۲ دقیقه‌ای در صبحگاه',
      'تقدیر از کتاب‌خوان‌ترین کلاس و دانش‌آموزان برتر',
    ],
  },
  {
    id: 'tpl-olympiad',
    title: 'المپیاد ورزشی درون‌مدرسه‌ای',
    category: 'competition',
    description: 'برگزاری منسجم مسابقات فوتسال، تنیس روی میز، طناب‌کشی و شطرنج',
    estimatedDuration: '۳ هفته',
    tags: ['ورزش', 'مسابقه', 'تورنمنت'],
    steps: [
      'اعلام رشته‌های ورزشی و ثبت‌نام تیم‌های کلاسی',
      'قرعه‌کشی شفاف و انتشار پوستر جدول مسابقات',
      'زمان‌بندی بازی‌ها در زنگ تفریح و ساعات ورزش',
      'ثبت نتایج روزانه و اهدای مدال و لوح تقدیر در صبحگاه',
    ],
  },
  {
    id: 'tpl-quran-mahfel',
    title: 'محفل انس با قرآن و مرحله آموزشگاهی مسابقات',
    category: 'quran',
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
    description: 'فرآیند کامل ثبت‌نام کاندیداها، تبلیغات سالم، رأی‌گیری و تشکیل کمیته‌ها',
    estimatedDuration: '۱۰ روز',
    tags: ['شورا', 'آبان', 'مشارکت'],
    steps: [
      'تشکیل ستاد اجرایی و ثبت‌نام نامزدهای انتخاباتی',
      'بررسی صلاحیت و تعیین بازه ۴ روزه تبلیغات و معرفی برنامه‌ها',
      'آماده‌سازی صندوق رأی، تعرفه‌ها و محل اخذ رأی',
      'شمارش آرا با حضور ناظران، اعلام نتایج و صدور احکام اعضا',
    ],
  },
  {
    id: 'tpl-field-trip',
    title: 'اردوی علمی و تفریحی یک‌روزه',
    category: 'camp',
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
  const count = await db.templates.count();
  if (count === 0) {
    await db.templates.bulkPut(BUILTIN_TEMPLATES);
  }
}

export async function loadDemoData(): Promise<void> {
  const today = getTodayJalaliString();
  const now = new Date().toISOString();

  const classes: Classroom[] = [
    { id: 'cls-701', name: 'هفتم ۱ (بوعلی)', grade: 'پایه هفتم', advisor: 'آقای رضایی', createdAt: now },
    { id: 'cls-801', name: 'هشتم ۱ (رازى)', grade: 'پایه هشتم', advisor: 'آقای کریمی', createdAt: now },
    { id: 'cls-901', name: 'نهم ۱ (فردوسی)', grade: 'پایه نهم', advisor: 'آقای محمدی', createdAt: now },
  ];

  const groups: StudentGroup[] = [
    { id: 'grp-council', name: 'شورای دانش‌آموزی', type: 'council', description: 'اعضای منتخب شورای دانش‌آموزی مدرسه', createdAt: now },
    { id: 'grp-quran', name: 'گروه قاریان و مؤذنان', type: 'quran', description: 'اجرای تلاوت صبحگاه و اذان نماز جماعت', createdAt: now },
    { id: 'grp-media', name: 'کمیته رسانه و عکاسی', type: 'cultural', description: 'عکاسی، تدوین و مستندسازی رویدادها', createdAt: now },
  ];

  const students: Student[] = [
    { id: 'stu-1', fullName: 'امیرحسین احمدی', classId: 'cls-901', code: '9011', talents: ['فوتسال', 'اجرا'], groupIds: ['grp-council'], createdAt: now },
    { id: 'stu-2', fullName: 'محمدمهدی رضوی', classId: 'cls-901', code: '9012', talents: ['قرائت قرآن', 'اذان'], groupIds: ['grp-quran'], createdAt: now },
    { id: 'stu-3', fullName: 'علیرضا صادقی', classId: 'cls-801', code: '8011', talents: ['تنیس روی میز', 'عکاسی'], groupIds: ['grp-media'], createdAt: now },
    { id: 'stu-4', fullName: 'پارسا جعفری', classId: 'cls-801', code: '8012', talents: ['شطرنج', 'خوشنویسی'], groupIds: ['grp-council'], createdAt: now },
    { id: 'stu-5', fullName: 'طاها حسینی', classId: 'cls-701', code: '7011', talents: ['فوتسال', 'سرود'], groupIds: ['grp-quran'], createdAt: now },
    { id: 'stu-6', fullName: 'یاسین موسوی', classId: 'cls-701', code: '7012', talents: ['نقاشی', 'داستان‌نویسی'], groupIds: ['grp-media'], createdAt: now },
    { id: 'stu-7', fullName: 'سجاد نوری', classId: 'cls-901', code: '9013', talents: ['تنیس روی میز', 'رباتیک'], groupIds: [], createdAt: now },
    { id: 'stu-8', fullName: 'مانی شریفی', classId: 'cls-801', code: '8013', talents: ['شطرنج', 'شعرخوانی'], groupIds: ['grp-council'], createdAt: now },
  ];

  const activities: Activity[] = [
    {
      id: 'act-demo-1',
      title: 'جشنواره کتاب‌خوانی و نمایشگاه کتاب مدرسه',
      category: 'exhibition',
      date: today,
      time: '09:30',
      status: 'in_progress',
      priority: 'high',
      responsible: 'معاون پرورشی و شورای دانش‌آموزی',
      occasionId: 'sh-08-24',
      description: 'برپایی غرفه مبادله کتاب دانش‌آموزی و مسابقه معرفی کتاب برتر در زنگ تفریح',
      subtasks: [
        { id: 'st-1', title: 'اطلاع‌رسانی در کلاس‌ها و نصب پوستر', done: true },
        { id: 'st-2', title: 'چیدمان میزها در سالن اجتماعات', done: true },
        { id: 'st-3', title: 'ثبت اسامی شرکت‌کنندگان مسابقه خلاصه‌نویسی', done: false },
      ],
      participantStudentIds: ['stu-1', 'stu-4', 'stu-6'],
      reminderEnabled: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'act-demo-2',
      title: 'مراسم صبحگاه ویژه و تقدیر از برگزیدگان قرآنی',
      category: 'morning',
      date: today,
      time: '07:45',
      status: 'planned',
      priority: 'medium',
      responsible: 'کمیته قرآن و عترت',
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
        { id: 'p1', name: 'امیرحسین احمدی', studentId: 'stu-1', classLabel: 'نهم ۱' },
        { id: 'p2', name: 'علیرضا صادقی', studentId: 'stu-3', classLabel: 'هشتم ۱' },
        { id: 'p3', name: 'پارسا جعفری', studentId: 'stu-4', classLabel: 'هشتم ۱' },
        { id: 'p4', name: 'سجاد نوری', studentId: 'stu-7', classLabel: 'نهم ۱' },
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
        { studentId: 'stu-1', studentName: 'امیرحسین احمدی', classLabel: 'نهم ۱', consentReceived: true, feePaid: true, attended: false },
        { studentId: 'stu-3', studentName: 'علیرضا صادقی', classLabel: 'هشتم ۱', consentReceived: true, feePaid: false, attended: false },
        { studentId: 'stu-4', studentName: 'پارسا جعفری', classLabel: 'هشتم ۱', consentReceived: false, feePaid: false, attended: false },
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
      classLabel: 'نهم ۱ (فردوسی)',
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

  await db.transaction(
    'rw',
    [db.classrooms, db.studentGroups, db.students, db.activities, db.tournaments, db.camps, db.prayerRecords, db.awards, db.budget, db.templates],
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
    }
  );
}

export async function clearAllUserData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.classrooms, db.studentGroups, db.students, db.activities, db.tournaments, db.camps, db.prayerRecords, db.awards, db.budget, db.archiveDocs, db.customOccasions, db.occasionOverrides],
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
      ]);
    }
  );
}

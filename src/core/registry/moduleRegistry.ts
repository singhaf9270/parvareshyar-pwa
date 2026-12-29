import {
  Award,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  Compass,
  LayoutDashboard,
  Settings,
  Star,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import type { AppModule } from '../types/module';
import { DashboardModule } from '../../modules/dashboard/DashboardModule';
import { CalendarModule } from '../../modules/calendar/CalendarModule';
import { ActivitiesModule } from '../../modules/activities/ActivitiesModule';
import { StrategicPlanModule } from '../../modules/strategic/StrategicPlanModule';
import { StudentEngagementModule } from '../../modules/engagement/StudentEngagementModule';
import { TournamentsModule } from '../../modules/tournaments/TournamentsModule';
import { StudentsModule } from '../../modules/students/StudentsModule';
import { CampsAndProgramsModule } from '../../modules/camps/CampsAndProgramsModule';
import { AwardsAndTemplatesModule } from '../../modules/awards/AwardsAndTemplatesModule';
import { FinanceAndArchiveModule } from '../../modules/finance-archive/FinanceAndArchiveModule';
import { SettingsModule } from '../../modules/settings/SettingsModule';

export const APP_MODULES: AppModule[] = [
  {
    id: 'dashboard',
    title: 'داشبورد هوشمند',
    shortTitle: 'خانه',
    description: 'نمای کلی برنامه روزانه، مناسبت‌های پیش‌رو و شاخص‌های کلیدی معاونت',
    icon: LayoutDashboard,
    group: 'core',
    showInMobileNav: true,
    component: DashboardModule,
  },
  {
    id: 'calendar',
    title: 'تقویم ۱۴۰۵-۱۴۰۶ و بازه‌ها',
    shortTitle: 'تقویم',
    description: 'تقویم شمسی و قمری، ۱۷ بازه مناسبتی و فیلتر ۶ ساحت سند تحول بنیادین',
    icon: Calendar,
    group: 'core',
    showInMobileNav: true,
    component: CalendarModule,
  },
  {
    id: 'activities',
    title: 'فعالیت‌ها و مراسم',
    shortTitle: 'فعالیت‌ها',
    description: 'برنامه‌ریزی بر اساس ۶ ساحت، تشکل‌ها، وظایف اجرایی و پیگیری مراحل',
    icon: CheckSquare,
    group: 'core',
    showInMobileNav: true,
    component: ActivitiesModule,
  },
  {
    id: 'strategic',
    title: 'اولویت‌ها، شورا و صبحگاه',
    shortTitle: 'اولویت‌ها',
    description: 'شاخص‌های ۲۶گانه، نقشه راه، برنامه سالانه شورا، صبحگاه و بانک ۱۶۹ فعالیت',
    icon: ClipboardCheck,
    group: 'core',
    component: StrategicPlanModule,
  },
  {
    id: 'engagement',
    title: 'لیگ پرورشی و مشارکت',
    shortTitle: 'لیگ پرورشی',
    description: 'لیگ امتیازدهی کلاس‌ها، کارت مأموریت ماهانه، صندوق کارهای خوب و دیوار افتخار',
    icon: Star,
    group: 'management',
    showInMobileNav: true,
    component: StudentEngagementModule,
  },
  {
    id: 'tournaments',
    title: 'مسابقات و تورنمنت‌ها',
    shortTitle: 'مسابقات',
    description: 'قرعه‌کشی حذفی و لیگ، امتیازدهی قرآنی/هنری و تولید پوستر گرافیکی',
    icon: Trophy,
    group: 'management',
    component: TournamentsModule,
  },
  {
    id: 'students',
    title: 'دانش‌آموزان و تشکل‌ها',
    shortTitle: 'دانش‌آموزان',
    description: 'مدیریت کلاس‌ها، ۸ تشکل دانش‌آموزی، استعدادها و پرونده مشارکت',
    icon: Users,
    group: 'management',
    component: StudentsModule,
  },
  {
    id: 'camps',
    title: 'اردوها و نماز جماعت',
    shortTitle: 'اردو و نماز',
    description: 'چک‌لیست ایمنی و رضایت‌نامه اردوها و آمار روزانه اقامه نماز جماعت',
    icon: Compass,
    group: 'management',
    component: CampsAndProgramsModule,
  },
  {
    id: 'awards',
    title: 'تقدیرنامه و بانک ایده‌ها',
    shortTitle: 'تقدیرنامه',
    description: 'استودیو لوح تقدیر A4 و ۱۲ ایده اجرایی برتر + ترکیب ۱۰گانه دبستان رازی',
    icon: Award,
    group: 'tools',
    component: AwardsAndTemplatesModule,
  },
  {
    id: 'finance',
    title: 'بودجه، آرشیو و گزارش ساحت‌ها',
    shortTitle: 'گزارش و مالی',
    description: 'بودجه، آرشیو آفلاین تصاویر و کارنامه عملکرد به تفکیک ۶ ساحت',
    icon: Wallet,
    group: 'tools',
    component: FinanceAndArchiveModule,
  },
  {
    id: 'settings',
    title: 'پشتیبان‌گیری و تنظیمات',
    shortTitle: 'تنظیمات',
    description: 'استقلال داده‌ها، اتصال پوشه محلی، پشتیبان SHA-256 و مشخصات مدرسه',
    icon: Settings,
    group: 'tools',
    component: SettingsModule,
  },
];

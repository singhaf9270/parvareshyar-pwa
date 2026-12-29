import {
  Award,
  Calendar,
  CheckSquare,
  Compass,
  LayoutDashboard,
  Settings,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import type { AppModule } from '../types/module';
import { DashboardModule } from '../../modules/dashboard/DashboardModule';
import { CalendarModule } from '../../modules/calendar/CalendarModule';
import { ActivitiesModule } from '../../modules/activities/ActivitiesModule';
import { TournamentsModule } from '../../modules/tournaments/TournamentsModule';
import { StudentsModule } from '../../modules/students/StudentsModule';
import { CampsAndProgramsModule } from '../../modules/camps/CampsAndProgramsModule';
import { AwardsAndTemplatesModule } from '../../modules/awards/AwardsAndTemplatesModule';
import { FinanceAndArchiveModule } from '../../modules/finance-archive/FinanceAndArchiveModule';
import { SettingsModule } from '../../modules/settings/SettingsModule';

/**
 * Central Plug-and-Play Module Registry.
 * To add a new feature module in the future, create its folder under src/modules/
 * and register one entry here without touching any existing module!
 */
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
    title: 'تقویم و مناسبت‌ها',
    shortTitle: 'تقویم',
    description: 'تقویم شمسی متصل به بانک مستقل مناسبت‌های ملی، مذهبی و مدرسه',
    icon: Calendar,
    group: 'core',
    showInMobileNav: true,
    component: CalendarModule,
  },
  {
    id: 'activities',
    title: 'فعالیت‌ها و مراسم',
    shortTitle: 'فعالیت‌ها',
    description: 'برنامه‌ریزی صبحگاه، جشن‌ها، وظایف اجرایی و پیگیری مراحل کار',
    icon: CheckSquare,
    group: 'core',
    showInMobileNav: true,
    component: ActivitiesModule,
  },
  {
    id: 'tournaments',
    title: 'مسابقات و تورنمنت‌ها',
    shortTitle: 'مسابقات',
    description: 'قرعه‌کشی حذفی و لیگ، امتیازدهی قرآنی/هنری و تولید پوستر گرافیکی',
    icon: Trophy,
    group: 'management',
    showInMobileNav: true,
    component: TournamentsModule,
  },
  {
    id: 'students',
    title: 'دانش‌آموزان و تشکل‌ها',
    shortTitle: 'دانش‌آموزان',
    description: 'مدیریت کلاس‌ها، شورای دانش‌آموزی، استعدادها و پرونده مشارکت',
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
    description: 'استودیو صدور لوح تقدیر باکیفیت چاپ و قالب‌های آماده اجرای برنامه',
    icon: Award,
    group: 'tools',
    component: AwardsAndTemplatesModule,
  },
  {
    id: 'finance',
    title: 'بودجه، آرشیو و گزارش',
    shortTitle: 'گزارش و مالی',
    description: 'مدیریت هزینه‌های پرورشی، آرشیو آفلاین تصاویر و کارنامه چاپی عملکرد',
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

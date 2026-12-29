/**
 * Pure zero-dependency Jalali (Solar Hijri) Calendar Engine
 * Based on the standard Kazimierz Borkowski / Behdad Esfahbod algorithm
 */

export interface JalaliDate {
  jy: number;
  jm: number; // 1..12
  jd: number; // 1..31
}

export interface GregorianDate {
  gy: number;
  gm: number; // 1..12
  gd: number; // 1..31
}

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;
export const WEEKDAYS_FULL = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
] as const;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function div(a: number, b: number): number {
  return ~~(a / b);
}

function mod(a: number, b: number): number {
  return a - ~~(a / b) * b;
}

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
  2192, 2262, 2324, 2394, 2456, 3178,
];

function jalCal(jy: number) {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jm = 0;
  let jump = 0;

  if (jy < jp || jy >= BREAKS[bl - 1]) {
    throw new Error(`Invalid Jalali year: ${jy}`);
  }

  for (let i = 1; i < bl; i += 1) {
    jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;

  return { leap, gy, march };
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): GregorianDate {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  let jm: number;
  let jd: number;

  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31);
      jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    } else {
      k -= 186;
    }
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  jm = 7 + div(k, 30);
  jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd));
}

export function toGregorian(jy: number, jm: number, jd: number): GregorianDate {
  return d2g(j2d(jy, jm, jd));
}

export function getTodayJalali(): JalaliDate {
  const now = new Date();
  return toJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function formatJalaliISO(date: JalaliDate): string {
  const y = String(date.jy).padStart(4, '0');
  const m = String(date.jm).padStart(2, '0');
  const d = String(date.jd).padStart(2, '0');
  return `${y}/${m}/${d}`;
}

export function parseJalaliISO(str: string): JalaliDate | null {
  if (!str) return null;
  const clean = toEnglishDigits(str).trim().replace(/-/g, '/');
  const parts = clean.split('/');
  if (parts.length !== 3) return null;
  const jy = Number(parts[0]);
  const jm = Number(parts[1]);
  const jd = Number(parts[2]);
  if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd)) return null;
  if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12) return null;
  const maxD = jalaliMonthLength(jy, jm);
  if (jd < 1 || jd > maxD) return null;
  return { jy, jm, jd };
}

export function getTodayJalaliString(): string {
  return formatJalaliISO(getTodayJalali());
}

export function formatJalaliReadable(isoStr: string): string {
  const parsed = parseJalaliISO(isoStr);
  if (!parsed) return toPersianDigits(isoStr);
  return `${toPersianDigits(parsed.jd)} ${JALALI_MONTHS[parsed.jm - 1]} ${toPersianDigits(parsed.jy)}`;
}

/**
 * Returns weekday index where 0 = Saturday (شنبه) ... 6 = Friday (جمعه)
 */
export function getJalaliWeekday(jy: number, jm: number, jd: number): number {
  const g = toGregorian(jy, jm, jd);
  const jsDay = new Date(g.gy, g.gm - 1, g.gd).getDay(); // 0=Sun..6=Sat
  return (jsDay + 1) % 7; // 0=Sat, 1=Sun, ..., 6=Fri
}

export function getJalaliDayDiff(dateStrA: string, dateStrB: string): number {
  const a = parseJalaliISO(dateStrA);
  const b = parseJalaliISO(dateStrB);
  if (!a || !b) return 0;
  return j2d(a.jy, a.jm, a.jd) - j2d(b.jy, b.jm, b.jd);
}

export function formatCurrencyToman(amount: number): string {
  const formatted = Math.abs(Math.round(amount)).toLocaleString('en-US');
  const sign = amount < 0 ? '-' : '';
  return `${sign}${toPersianDigits(formatted)} تومان`;
}

export interface CalendarCell {
  jy: number;
  jm: number;
  jd: number;
  iso: string;
  isCurrentMonth: boolean;
  isToday: boolean;
  weekday: number; // 0=Sat..6=Fri
}

export function getJalaliMonthGrid(jy: number, jm: number): CalendarCell[] {
  const todayIso = getTodayJalaliString();
  const daysInMonth = jalaliMonthLength(jy, jm);
  const firstWeekday = getJalaliWeekday(jy, jm, 1);

  const prevYear = jm === 1 ? jy - 1 : jy;
  const prevMonth = jm === 1 ? 12 : jm - 1;
  const prevMonthDays = jalaliMonthLength(prevYear, prevMonth);

  const nextYear = jm === 12 ? jy + 1 : jy;
  const nextMonth = jm === 12 ? 1 : jm + 1;

  const cells: CalendarCell[] = [];

  for (let i = firstWeekday - 1; i >= 0; i -= 1) {
    const jd = prevMonthDays - i;
    const iso = formatJalaliISO({ jy: prevYear, jm: prevMonth, jd });
    cells.push({
      jy: prevYear,
      jm: prevMonth,
      jd,
      iso,
      isCurrentMonth: false,
      isToday: iso === todayIso,
      weekday: cells.length % 7,
    });
  }

  for (let jd = 1; jd <= daysInMonth; jd += 1) {
    const iso = formatJalaliISO({ jy, jm, jd });
    cells.push({
      jy,
      jm,
      jd,
      iso,
      isCurrentMonth: true,
      isToday: iso === todayIso,
      weekday: cells.length % 7,
    });
  }

  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    const iso = formatJalaliISO({ jy: nextYear, jm: nextMonth, jd: nextDay });
    cells.push({
      jy: nextYear,
      jm: nextMonth,
      jd: nextDay,
      iso,
      isCurrentMonth: false,
      isToday: iso === todayIso,
      weekday: cells.length % 7,
    });
    nextDay += 1;
  }

  return cells;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

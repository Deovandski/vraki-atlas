// The Vraki calendar as numbers: which day a date is, and which date a day is. No screen code.
// A day is one number that only goes up: day 0 is Asa 1st, 0 A.G., a Freeday. What comes after the point is the time,
// counted from midnight, so 0.5 is noon. The months, the weekdays and the Earth year beside a Vraki one are
// HusbandOutWorld's ("Gregorian Calendar Comparison" in World Calendar & UOM.xlsx; content/site.json, castle_mood).
export interface Month {
  name: string;
  season: string;
  days: number;
}
export const MONTHS: Month[] = [
  { name: 'Asa', season: 'Spring', days: 85 },
  { name: 'Paulin', season: 'Summer', days: 110 },
  { name: 'Moacir', season: 'Fall', days: 85 },
  { name: 'Adrian', season: 'Winter', days: 85 },
];
export const WEEK = ['Freeday', 'Tollday', 'Sannday', 'Gannday', 'Forrday'];
export const YEAR = MONTHS.reduce((n, m) => n + m.days, 0); // 365: exactly 73 weeks, so each month starts on a Freeday
const EPOCH = [2019, 1093]; // the Earth year, and the Vraki year beside it

/** `month` counts from 0 (Asa), `date` from 1. A date past the month's end is its last day. */
export const dayOf = (year: number, month: number, date: number): number =>
  year * YEAR +
  MONTHS.slice(0, month).reduce((n, m) => n + m.days, 0) +
  Math.min(MONTHS[month].days, Math.max(1, date)) -
  1;

export interface VrakiDate {
  year: number;
  month: number;
  date: number;
  season: string;
  weekday: string;
  /** Day of the year, from 0. */ of: number;
  /** The time, 0 to 1 from midnight. */ time: number;
}
export function dateOf(day: number): VrakiDate {
  const whole = Math.floor(day),
    year = Math.floor(whole / YEAR),
    of = whole - year * YEAR;
  let month = 0,
    left = of;
  while (left >= MONTHS[month].days) left -= MONTHS[month++].days;
  return {
    year,
    month,
    date: left + 1,
    season: MONTHS[month].season,
    weekday: WEEK[((whole % 5) + 5) % 5],
    of,
    time: day - whole,
  };
}

/** "Adrian 80th, 1039 A.G." */
export function dateWords(day: number): string {
  const { year, month, date } = dateOf(day),
    ten = date % 100,
    end = ten > 10 && ten < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][date % 10] ?? 'th');
  return `${MONTHS[month].name} ${date}${end}, ${year} A.G.`;
}

/** The Vraki day beside a moment on Earth, by UTC. February 29 is February 28's day. */
export function dayOnEarth(now: Date): number {
  const year = now.getUTCFullYear(),
    leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  const start = Date.UTC(year, 0, 1),
    days = (now.getTime() - start) / 86_400_000;
  return (EPOCH[1] + year - EPOCH[0]) * YEAR + (leap && days >= 59 ? days - 1 : days);
}

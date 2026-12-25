const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parse YYYY-MM-DD as local noon so timezone shifts never move the calendar day. */
export function fromISODate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function diffCalendarDays(fromISO: string, toISO: string): number {
  const a = fromISODate(fromISO);
  const b = fromISODate(toISO);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** "03 Jan" */
export function formatDayMonth(iso: string): string {
  const date = fromISODate(iso);
  return `${String(date.getDate()).padStart(2, '0')} ${MONTHS[date.getMonth()]}`;
}

/** "03 JAN" */
export function formatDayMonthUpper(iso: string): string {
  return formatDayMonth(iso).toUpperCase();
}

/** "Sat" */
export function formatWeekday(iso: string): string {
  return WEEKDAYS[fromISODate(iso).getDay()];
}

/** "Sat, 03 Jan" */
export function formatWeekdayDayMonth(iso: string): string {
  const date = fromISODate(iso);
  return `${WEEKDAYS[date.getDay()]}, ${formatDayMonth(iso)}`;
}

/** "03 Jan 2027" */
export function formatFullDate(iso: string): string {
  const date = fromISODate(iso);
  return `${formatDayMonth(iso)} ${date.getFullYear()}`;
}

/** "January 2027" */
export function formatMonthYear(date: Date): string {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatMonthShort(date: Date): string {
  return MONTHS[date.getMonth()];
}

/** "SAN" style day-of-week initial used in calendar headers. */
export function weekdayLabelsMondayFirst(): string[] {
  return ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
}

/** 42 calendar cells (6 weeks) starting on Monday. */
export function getMonthMatrix(year: number, month: number): (Date | null)[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: 42 }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells[offset + day - 1] = new Date(year, month, day);
  }
  return cells;
}

export function formatClockTime(hours: number, minutes: number, seconds = 0): string {
  return [hours, minutes, seconds].map((part) => String(Math.max(0, Math.floor(part))).padStart(2, '0')).join(':');
}

/** 615 → "10h 15m" */
export function formatMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round(totalMinutes % 60);
  return hours > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes}m`;
}

/** 20520 → "5h 42m" */
export function formatEtaShort(totalSeconds: number): string {
  const minutes = Math.max(0, Math.ceil(totalSeconds / 60));
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, '0')}h ${String(minutes % 60).padStart(2, '0')}m`;
}

/** 11520 → "3H 12M REMAINING" (ceil keeps the initial minutes intact for the first minute). */
export function formatRemainingCountdown(totalSeconds: number): string {
  const minutes = Math.max(0, Math.ceil(totalSeconds / 60));
  const hours = Math.floor(minutes / 60);
  return `${hours}H ${String(minutes % 60).padStart(2, '0')}M REMAINING`;
}

export function relativeTimeFromNow(iso: string, now = new Date()): string {
  const deltaMs = now.getTime() - new Date(iso).getTime();
  const mins = Math.max(0, Math.round(deltaMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export { MONTHS, WEEKDAYS };

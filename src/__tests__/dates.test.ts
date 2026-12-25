import { describe, expect, it } from 'vitest';
import {
  addDays,
  diffCalendarDays,
  formatDayMonth,
  formatDayMonthUpper,
  formatEtaShort,
  formatMinutes,
  formatRemainingCountdown,
  formatWeekday,
  formatWeekdayDayMonth,
  fromISODate,
  getMonthMatrix,
  relativeTimeFromNow,
  toISODate,
} from '../utils/dates';

describe('date formatting helpers', () => {
  it('formats the live-activity countdown and ETA strings', () => {
    expect(formatRemainingCountdown(11_520)).toBe('3H 12M REMAINING');
    expect(formatRemainingCountdown(7_200)).toBe('2H 00M REMAINING');
    expect(formatRemainingCountdown(0)).toBe('0H 00M REMAINING');
    expect(formatEtaShort(20_520)).toBe('05h 42m');
    expect(formatEtaShort(0)).toBe('00h 00m');
    expect(formatMinutes(615)).toBe('10h 15m');
    expect(formatMinutes(250)).toBe('4h 10m');
    expect(formatMinutes(45)).toBe('45m');
  });

  it('round-trips ISO dates in local time without timezone drift', () => {
    expect(toISODate(fromISODate('2026-07-18'))).toBe('2026-07-18');
    expect(diffCalendarDays('2026-07-02', '2026-07-09')).toBe(7);
    expect(toISODate(addDays(new Date(2026, 11, 29), 5))).toBe('2027-01-03');
  });

  it('formats day/month labels used across prices, calendar and chips', () => {
    expect(formatDayMonth('2026-07-18')).toBe('18 Jul');
    expect(formatDayMonthUpper('2026-07-18')).toBe('18 JUL');
    expect(formatWeekday('2026-07-18')).toBe('Sat');
    expect(formatWeekdayDayMonth('2026-07-18')).toBe('Sat, 18 Jul');
  });

  it('builds a 42-cell Monday-first month matrix', () => {
    const cells = getMonthMatrix(2026, 6); // July 2026 starts on a Wednesday
    expect(cells).toHaveLength(42);
    expect(cells.slice(0, 2)).toEqual([null, null]);
    expect(cells[2] && toISODate(cells[2])).toBe('2026-07-01');
    expect(cells.filter(Boolean)).toHaveLength(31);
  });

  it('renders relative timestamps', () => {
    const now = new Date('2026-07-01T12:00:00Z');
    expect(relativeTimeFromNow('2026-07-01T11:59:40Z', now)).toBe('Just now');
    expect(relativeTimeFromNow('2026-07-01T11:45:00Z', now)).toBe('15m ago');
    expect(relativeTimeFromNow('2026-07-01T09:00:00Z', now)).toBe('3h ago');
    expect(relativeTimeFromNow('2026-06-29T12:00:00Z', now)).toBe('2d ago');
  });
});

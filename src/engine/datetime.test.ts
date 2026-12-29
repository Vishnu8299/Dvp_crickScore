import { describe, expect, it } from 'vitest';
import {
  buildCalendarCells,
  formatDisplayTime,
  formatIsoDate,
  parseDateParts,
  parseTime12Hour,
  to24HourTime,
} from './datetime';

describe('Calendar and time picker helpers', () => {
  it('parses YYYY-MM-DD and builds a complete month calendar grid', () => {
    expect(parseDateParts('2026-12-29')).toEqual({
      year: 2026,
      monthIndex: 11,
      day: 29,
    });

    const cells = buildCalendarCells(2026, 11); // Dec 2026 starts on Tuesday
    expect(cells.length).toBe(35);
    const decDays = cells.filter((c) => c.inCurrentMonth);
    expect(decDays).toHaveLength(31);
    expect(decDays[0].isoDate).toBe('2026-12-01');
    expect(decDays[30].isoDate).toBe('2026-12-31');

    expect(formatIsoDate(2026, 11, 32)).toBe('2027-01-01');
  });

  it('converts cleanly between 24h HH:mm and 12h AM/PM parts', () => {
    expect(parseTime12Hour('00:05')).toEqual({
      hour12: 12,
      minute: 5,
      period: 'AM',
    });
    expect(parseTime12Hour('12:00')).toEqual({
      hour12: 12,
      minute: 0,
      period: 'PM',
    });
    expect(parseTime12Hour('15:45')).toEqual({
      hour12: 3,
      minute: 45,
      period: 'PM',
    });

    expect(to24HourTime(12, 0, 'AM')).toBe('00:00');
    expect(to24HourTime(12, 30, 'PM')).toBe('12:30');
    expect(to24HourTime(4, 15, 'PM')).toBe('16:15');
    expect(formatDisplayTime('09:30')).toBe('09:30 AM');
    expect(formatDisplayTime('21:05')).toBe('09:05 PM');
  });
});

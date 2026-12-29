export interface DateParts {
  year: number;
  monthIndex: number; // 0..11
  day: number; // 1..31
}

export interface CalendarCell {
  isoDate: string;
  day: number;
  inCurrentMonth: boolean;
}

export interface Time12Parts {
  hour12: number; // 1..12
  minute: number; // 0..59
  period: 'AM' | 'PM';
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoDate(
  year: number,
  monthIndex: number,
  day: number,
): string {
  const dt = new Date(year, monthIndex, day);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

export function parseDateParts(dateStr: string): DateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (match) {
    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    const day = Number(match[3]);
    const check = new Date(year, monthIndex, day);
    if (
      check.getFullYear() === year &&
      check.getMonth() === monthIndex &&
      check.getDate() === day
    ) {
      return { year, monthIndex, day };
    }
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    monthIndex: now.getMonth(),
    day: now.getDate(),
  };
}

export function buildCalendarCells(
  year: number,
  monthIndex: number,
): CalendarCell[] {
  const firstDayWeekday = new Date(year, monthIndex, 1).getDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalSlots = firstDayWeekday + daysInMonth > 35 ? 42 : 35;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalSlots; i++) {
    const dayOffset = i - firstDayWeekday + 1;
    const dt = new Date(year, monthIndex, dayOffset);
    cells.push({
      isoDate: formatIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate()),
      day: dt.getDate(),
      inCurrentMonth:
        dt.getFullYear() === year && dt.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function parseTime12Hour(hhmm: string): Time12Parts {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) {
    return { hour12: 9, minute: 30, period: 'AM' };
  }
  const hour24 = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2])));
  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const mod = hour24 % 12;
  const hour12 = mod === 0 ? 12 : mod;
  return { hour12, minute, period };
}

export function to24HourTime(
  hour12: number,
  minute: number,
  period: 'AM' | 'PM',
): string {
  const clampedHour = Math.min(12, Math.max(1, hour12));
  const clampedMin = Math.min(59, Math.max(0, minute));
  let hour24 = clampedHour % 12;
  if (period === 'PM') {
    hour24 += 12;
  }
  return `${pad2(hour24)}:${pad2(clampedMin)}`;
}

export function formatDisplayDate(dateStr: string): string {
  const { year, monthIndex, day } = parseDateParts(dateStr);
  return new Date(year, monthIndex, day).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDisplayTime(hhmm: string): string {
  const { hour12, minute, period } = parseTime12Hour(hhmm);
  return `${pad2(hour12)}:${pad2(minute)} ${period}`;
}

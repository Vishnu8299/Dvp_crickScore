import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  buildCalendarCells,
  formatDisplayDate,
  formatDisplayTime,
  formatIsoDate,
  pad2,
  parseDateParts,
  parseTime12Hour,
  to24HourTime,
} from '../engine/datetime';

interface DateTimeCalendarPickerProps {
  date: string;
  time: string;
  onDateChange: (nextDate: string) => void;
  onTimeChange: (nextTime: string) => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
const MINUTE_STEPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;
const QUICK_SLOTS: { label: string; time24: string }[] = [
  { label: '9:00 AM', time24: '09:00' },
  { label: '10:00 AM', time24: '10:00' },
  { label: '11:00 AM', time24: '11:00' },
  { label: '1:00 PM', time24: '13:00' },
  { label: '2:00 PM', time24: '14:00' },
  { label: '3:00 PM', time24: '15:00' },
];

export function DateTimeCalendarPicker({
  date,
  time,
  onDateChange,
  onTimeChange,
}: DateTimeCalendarPickerProps) {
  const [openPanel, setOpenPanel] = useState<'date' | 'time' | null>(null);

  const selectedParts = useMemo(() => parseDateParts(date), [date]);
  const [viewYear, setViewYear] = useState(selectedParts.year);
  const [viewMonth, setViewMonth] = useState(selectedParts.monthIndex);

  useEffect(() => {
    setViewYear(selectedParts.year);
    setViewMonth(selectedParts.monthIndex);
  }, [selectedParts.year, selectedParts.monthIndex]);

  const calendarCells = useMemo(
    () => buildCalendarCells(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const timeParts = useMemo(() => parseTime12Hour(time), [time]);

  const now = new Date();
  const todayIso = formatIsoDate(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const tomorrowIso = formatIsoDate(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  );
  const plusTwoIso = formatIsoDate(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 2,
  );

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    'en-IN',
    {
      month: 'long',
      year: 'numeric',
    },
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const selectDateIso = (iso: string) => {
    onDateChange(iso);
    const parts = parseDateParts(iso);
    setViewYear(parts.year);
    setViewMonth(parts.monthIndex);
  };

  return (
    <div className="space-y-3">
      {/* Trigger Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
            Date
          </span>
          <button
            type="button"
            aria-expanded={openPanel === 'date'}
            onClick={() =>
              setOpenPanel((curr) => (curr === 'date' ? null : 'date'))
            }
            className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
              openPanel === 'date'
                ? 'border-[#FFC233] bg-[#0B1B3A] text-[#FFC233] ring-2 ring-[#FFC233]/30'
                : 'border-white/15 bg-[#0B1B3A] text-[#F7F9FF] hover:border-[#FFC233]/45'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <svg
                className="h-4 w-4 shrink-0 text-[#FFC233]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              <span className="truncate">{formatDisplayDate(date)}</span>
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFC233]/85">
              {openPanel === 'date' ? 'Hide' : 'Pick'}
            </span>
          </button>
        </div>

        <div>
          <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
            Time
          </span>
          <button
            type="button"
            aria-expanded={openPanel === 'time'}
            onClick={() =>
              setOpenPanel((curr) => (curr === 'time' ? null : 'time'))
            }
            className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
              openPanel === 'time'
                ? 'border-[#FFC233] bg-[#0B1B3A] text-[#FFC233] ring-2 ring-[#FFC233]/30'
                : 'border-white/15 bg-[#0B1B3A] text-[#F7F9FF] hover:border-[#FFC233]/45'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <svg
                className="h-4 w-4 shrink-0 text-[#FFC233]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              <span className="font-scoreboard text-base font-bold tabular-nums">
                {formatDisplayTime(time)}
              </span>
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFC233]/85">
              {openPanel === 'time' ? 'Hide' : 'Pick'}
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Calendar / Time Panel */}
      <AnimatePresence initial={false}>
        {openPanel === 'date' && (
          <motion.div
            key="calendar-panel"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-3 rounded-2xl border border-[#FFC233]/30 bg-[#0B1B3A] p-3.5 shadow-lg"
          >
            {/* Quick Date Chips */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Today', iso: todayIso },
                  { label: 'Tomorrow', iso: tomorrowIso },
                  { label: '+2 Days', iso: plusTwoIso },
                ].map((quick) => {
                  const active = date === quick.iso;
                  return (
                    <button
                      key={quick.label}
                      type="button"
                      onClick={() => selectDateIso(quick.iso)}
                      className={`min-h-[44px] rounded-lg px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                        active
                          ? 'bg-[#FFC233] text-[#0B1B3A]'
                          : 'border border-white/15 bg-[#132A55] text-[#F7F9FF]/85 hover:border-[#FFC233]/40'
                      }`}
                    >
                      {quick.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setOpenPanel('time')}
                className="min-h-[44px] rounded-lg bg-[#FFC233] px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A]"
              >
                Set Time →
              </button>
            </div>

            {/* Month Navigation */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/15 bg-[#132A55] font-bold text-[#FFC233] hover:border-[#FFC233]"
              >
                ‹
              </button>

              <span className="font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                {monthTitle}
              </span>

              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/15 bg-[#132A55] font-bold text-[#FFC233] hover:border-[#FFC233]"
              >
                ›
              </button>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((wd) => (
                <span
                  key={wd}
                  className="py-1 text-[11px] font-bold uppercase tracking-wider text-[#FFC233]/80"
                >
                  {wd}
                </span>
              ))}
            </div>

            {/* Calendar Day Grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell) => {
                const isSelected = cell.isoDate === date;
                const isToday = cell.isoDate === todayIso;
                return (
                  <button
                    key={cell.isoDate}
                    type="button"
                    onClick={() => {
                      selectDateIso(cell.isoDate);
                      setOpenPanel('time');
                    }}
                    className={`flex min-h-[44px] items-center justify-center rounded-lg font-scoreboard text-sm font-bold tabular-nums transition-colors ${
                      isSelected
                        ? 'bg-[#FFC233] font-extrabold text-[#0B1B3A] shadow-sm'
                        : isToday
                          ? 'border border-[#FFC233]/60 bg-[#FFC233]/15 text-[#FFC233]'
                          : cell.inCurrentMonth
                            ? 'bg-[#132A55] text-[#F7F9FF] hover:bg-[#FFC233]/20'
                            : 'text-[#F7F9FF]/30 hover:bg-white/5'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}

        {openPanel === 'time' && (
          <motion.div
            key="time-panel"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-3 rounded-2xl border border-[#FFC233]/30 bg-[#0B1B3A] p-3.5 shadow-lg"
          >
            {/* Quick Match Time Slots */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FFC233]">
                  Quick Match Slots
                </span>
                <button
                  type="button"
                  onClick={() => setOpenPanel(null)}
                  className="min-h-[44px] rounded-lg bg-[#FFC233] px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A]"
                >
                  Done ✓
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {QUICK_SLOTS.map((slot) => {
                  const active = time === slot.time24;
                  return (
                    <button
                      key={slot.time24}
                      type="button"
                      onClick={() => {
                        onTimeChange(slot.time24);
                        setOpenPanel(null);
                      }}
                      className={`min-h-[44px] rounded-lg px-2 py-1.5 font-scoreboard text-xs font-bold tabular-nums transition-colors ${
                        active
                          ? 'bg-[#FFC233] font-extrabold text-[#0B1B3A]'
                          : 'border border-white/15 bg-[#132A55] text-[#F7F9FF] hover:border-[#FFC233]/40'
                      }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Hour / Minute / AM-PM Controls */}
            <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#F7F9FF]/70">
                  Hour
                </label>
                <select
                  aria-label="Hour"
                  value={timeParts.hour12}
                  onChange={(e) =>
                    onTimeChange(
                      to24HourTime(
                        Number(e.target.value),
                        timeParts.minute,
                        timeParts.period,
                      ),
                    )
                  }
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#132A55] px-2.5 py-2 font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]"
                >
                  {HOURS_12.map((h) => (
                    <option key={h} value={h}>
                      {pad2(h)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#F7F9FF]/70">
                  Minute
                </label>
                <select
                  aria-label="Minute"
                  value={timeParts.minute}
                  onChange={(e) =>
                    onTimeChange(
                      to24HourTime(
                        timeParts.hour12,
                        Number(e.target.value),
                        timeParts.period,
                      ),
                    )
                  }
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#132A55] px-2.5 py-2 font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]"
                >
                  {Array.from({ length: 60 }, (_, m) => (
                    <option key={m} value={m}>
                      {pad2(m)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#F7F9FF]/70">
                  AM / PM
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {(['AM', 'PM'] as const).map((p) => {
                    const active = timeParts.period === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() =>
                          onTimeChange(
                            to24HourTime(timeParts.hour12, timeParts.minute, p),
                          )
                        }
                        className={`min-h-[44px] rounded-xl py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                          active
                            ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                            : 'border border-white/15 bg-[#132A55] text-[#F7F9FF]/80'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 5-min Minute Quick Grid */}
            <div className="grid grid-cols-6 gap-1">
              {MINUTE_STEPS.map((m) => {
                const active = timeParts.minute === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      onTimeChange(
                        to24HourTime(timeParts.hour12, m, timeParts.period),
                      )
                    }
                    className={`min-h-[44px] rounded-md py-1 font-scoreboard text-xs font-bold tabular-nums ${
                      active
                        ? 'bg-[#FFC233] text-[#0B1B3A]'
                        : 'bg-[#132A55] text-[#F7F9FF]/80 hover:bg-[#FFC233]/20'
                    }`}
                  >
                    :{pad2(m)}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

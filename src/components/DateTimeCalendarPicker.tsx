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
  { label: '08:00 AM', time24: '08:00' },
  { label: '09:30 AM', time24: '09:30' },
  { label: '11:30 AM', time24: '11:30' },
  { label: '01:30 PM', time24: '13:30' },
  { label: '03:30 PM', time24: '15:30' },
  { label: '05:00 PM', time24: '17:00' },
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
          <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
            Date
          </span>
          <button
            type="button"
            aria-expanded={openPanel === 'date'}
            onClick={() =>
              setOpenPanel((curr) => (curr === 'date' ? null : 'date'))
            }
            className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
              openPanel === 'date'
                ? 'border-straw bg-straw/15 text-deep-green ring-2 ring-straw/30 dark:bg-[#071F17] dark:text-straw'
                : 'border-deep-green/20 bg-chalk text-deep-green hover:border-deep-green/40 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk dark:hover:border-straw/50'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <svg
                className="h-4 w-4 shrink-0 text-ball-red dark:text-straw"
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
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-deep-green/60 dark:text-straw/80">
              {openPanel === 'date' ? 'Hide' : 'Pick'}
            </span>
          </button>
        </div>

        <div>
          <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
            Time
          </span>
          <button
            type="button"
            aria-expanded={openPanel === 'time'}
            onClick={() =>
              setOpenPanel((curr) => (curr === 'time' ? null : 'time'))
            }
            className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
              openPanel === 'time'
                ? 'border-straw bg-straw/15 text-deep-green ring-2 ring-straw/30 dark:bg-[#071F17] dark:text-straw'
                : 'border-deep-green/20 bg-chalk text-deep-green hover:border-deep-green/40 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk dark:hover:border-straw/50'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <svg
                className="h-4 w-4 shrink-0 text-ball-red dark:text-straw"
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
              <span className="font-scoreboard text-base font-bold">
                {formatDisplayTime(time)}
              </span>
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-deep-green/60 dark:text-straw/80">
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
            className="space-y-3 rounded-2xl border border-deep-green/20 bg-chalk p-3.5 shadow-sm dark:border-straw/30 dark:bg-[#071F17]"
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
                      className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                        active
                          ? 'bg-straw text-deep-green'
                          : 'border border-deep-green/15 bg-white text-deep-green/80 hover:border-deep-green/35 dark:border-straw/20 dark:bg-[#0B2D22] dark:text-chalk/85'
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
                className="rounded-lg bg-deep-green px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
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
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-deep-green/20 bg-white font-bold text-deep-green hover:bg-straw/25 dark:border-straw/25 dark:bg-[#0B2D22] dark:text-straw"
              >
                ‹
              </button>

              <span className="font-display text-lg font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                {monthTitle}
              </span>

              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-deep-green/20 bg-white font-bold text-deep-green hover:bg-straw/25 dark:border-straw/25 dark:bg-[#0B2D22] dark:text-straw"
              >
                ›
              </button>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((wd) => (
                <span
                  key={wd}
                  className="py-1 text-[11px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-straw/75"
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
                    className={`flex h-9 items-center justify-center rounded-lg font-scoreboard text-sm font-bold transition-colors ${
                      isSelected
                        ? 'bg-straw font-extrabold text-deep-green shadow-sm'
                        : isToday
                          ? 'border border-ball-red/60 bg-ball-red/10 text-ball-red dark:border-straw/60 dark:text-straw'
                          : cell.inCurrentMonth
                            ? 'bg-white text-deep-green hover:bg-straw/25 dark:bg-[#0B2D22] dark:text-chalk dark:hover:bg-straw/20'
                            : 'text-deep-green/35 hover:bg-white/60 dark:text-chalk/30 dark:hover:bg-white/5'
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
            className="space-y-3 rounded-2xl border border-deep-green/20 bg-chalk p-3.5 shadow-sm dark:border-straw/30 dark:bg-[#071F17]"
          >
            {/* Quick Match Time Slots */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-deep-green/70 dark:text-straw">
                  Quick Match Slots
                </span>
                <button
                  type="button"
                  onClick={() => setOpenPanel(null)}
                  className="rounded-lg bg-deep-green px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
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
                      className={`rounded-lg px-2 py-1.5 font-scoreboard text-xs font-bold transition-colors ${
                        active
                          ? 'bg-straw font-extrabold text-deep-green'
                          : 'border border-deep-green/15 bg-white text-deep-green hover:border-deep-green/35 dark:border-straw/20 dark:bg-[#0B2D22] dark:text-chalk'
                      }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Hour / Minute / AM-PM Controls */}
            <div className="grid grid-cols-3 gap-2 border-t border-deep-green/10 pt-2.5 dark:border-straw/15">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-chalk/70">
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
                  className="w-full rounded-xl border border-deep-green/20 bg-white px-2.5 py-2 font-scoreboard text-sm font-bold text-deep-green dark:border-straw/25 dark:bg-[#0B2D22] dark:text-chalk"
                >
                  {HOURS_12.map((h) => (
                    <option key={h} value={h}>
                      {pad2(h)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-chalk/70">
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
                  className="w-full rounded-xl border border-deep-green/20 bg-white px-2.5 py-2 font-scoreboard text-sm font-bold text-deep-green dark:border-straw/25 dark:bg-[#0B2D22] dark:text-chalk"
                >
                  {Array.from({ length: 60 }, (_, m) => (
                    <option key={m} value={m}>
                      {pad2(m)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-chalk/70">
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
                        className={`rounded-xl py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                          active
                            ? 'bg-straw text-deep-green shadow-sm'
                            : 'border border-deep-green/20 bg-white text-deep-green/75 dark:border-straw/25 dark:bg-[#0B2D22] dark:text-chalk/80'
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
                    className={`rounded-md py-1 font-scoreboard text-xs font-bold ${
                      active
                        ? 'bg-deep-green text-straw dark:bg-straw dark:text-deep-green'
                        : 'bg-white text-deep-green/80 hover:bg-straw/20 dark:bg-[#0B2D22] dark:text-chalk/80'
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

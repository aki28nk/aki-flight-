import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../state/AppContext';
import {
  addDays,
  addMonths,
  diffCalendarDays,
  formatDayMonth,
  formatMonthYear,
  fromISODate,
  getMonthMatrix,
  startOfDay,
  toISODate,
  todayISO,
  weekdayLabelsMondayFirst,
} from '../utils/dates';
import { Sheet } from './Sheet';
import { Icon } from './Icon';

type DateTarget = 'depart' | 'return';

interface DatePickerSheetProps {
  open: boolean;
  onClose: () => void;
  initialTarget: DateTarget;
}

const MAX_MONTHS_AHEAD = 11;

export function DatePickerSheet({ open, onClose, initialTarget }: DatePickerSheetProps) {
  const { state, updateSearch } = useApp();
  const { search } = state;
  const todayIso = todayISO();
  const isRound = search.tripType === 'round';

  const [target, setTarget] = useState<DateTarget>(initialTarget);
  const [cursor, setCursor] = useState<Date>(() => fromISODate(search.departDate));
  const [hint, setHint] = useState<string | null>(null);

  // Reset the sheet every time it opens so it always reflects the current search.
  useEffect(() => {
    if (!open) return;
    const nextTarget: DateTarget = initialTarget === 'return' && isRound ? 'return' : 'depart';
    setTarget(nextTarget);
    setCursor(fromISODate(nextTarget === 'return' ? search.returnDate : search.departDate));
    setHint(nextTarget === 'return' ? 'Pick a day after departure.' : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTarget]);

  const today = useMemo(() => startOfDay(new Date()), []);
  const minIso = todayIso;
  const maxIso = toISODate(addMonths(today, MAX_MONTHS_AHEAD + 1));

  const cells = useMemo(() => getMonthMatrix(cursor.getFullYear(), cursor.getMonth()), [cursor]);
  const weekdays = weekdayLabelsMondayFirst();

  const canGoPrev = cursor.getFullYear() > today.getFullYear() || (cursor.getFullYear() === today.getFullYear() && cursor.getMonth() > today.getMonth());
  const canGoNext =
    (cursor.getFullYear() - today.getFullYear()) * 12 + (cursor.getMonth() - today.getMonth()) < MAX_MONTHS_AHEAD;

  const changeTarget = (next: DateTarget) => {
    if (next === 'return' && !isRound) return;
    setTarget(next);
    setCursor(fromISODate(next === 'return' ? search.returnDate : search.departDate));
    setHint(next === 'return' ? 'Pick a day after departure.' : null);
  };

  const shiftCursor = (delta: number) => {
    setCursor((current) => addMonths(current, delta));
  };

  const applyDepart = (iso: string) => {
    const returnDate = search.returnDate > iso ? search.returnDate : toISODate(addDays(fromISODate(iso), 7));
    updateSearch({ departDate: iso, returnDate });
    if (isRound) {
      setTarget('return');
      setCursor(fromISODate(returnDate));
      setHint('Now pick your return date.');
    }
  };

  const applyReturn = (iso: string) => {
    if (iso <= search.departDate) return;
    updateSearch({ returnDate: iso });
    setHint(null);
  };

  const handleDay = (iso: string) => {
    if (target === 'depart') {
      if (iso < minIso || iso > maxIso) return;
      applyDepart(iso);
    } else {
      if (iso <= search.departDate || iso > maxIso) return;
      applyReturn(iso);
    }
  };

  const applyPreset = (days: number) => {
    const base = fromISODate(target === 'depart' ? todayIso : search.departDate);
    const nextIso = toISODate(addDays(base, days));
    if (target === 'depart') {
      applyDepart(nextIso);
    } else {
      applyReturn(nextIso);
    }
    setCursor(fromISODate(nextIso));
  };

  const presets = target === 'depart' ? [7, 14, 30] : [7, 14, 21];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="Trip dates"
      title={isRound ? 'When are you flying?' : 'Departure date'}
      className="date-sheet"
      footer={
        <div className="date-sheet__footer">
          <div className="date-sheet__summary">
            <span className="date-sheet__summary-label">{isRound ? 'ROUND TRIP' : 'ONE WAY'}</span>
            <span className="date-sheet__summary-value">
              {formatDayMonth(search.departDate)}
              {isRound ? ` → ${formatDayMonth(search.returnDate)}` : ''}
              {isRound ? <em> · {diffCalendarDays(search.departDate, search.returnDate)} nights</em> : null}
            </span>
          </div>
          <button type="button" className="button-primary date-sheet__done" onClick={onClose}>
            DONE
          </button>
        </div>
      }
    >
      {isRound && (
        <div className="date-tabs" role="tablist" aria-label="Choose departure or return date">
          <button
            type="button"
            role="tab"
            aria-selected={target === 'depart'}
            className={`date-tab ${target === 'depart' ? 'is-active' : ''}`}
            onClick={() => changeTarget('depart')}
          >
            <span className="date-tab__label">DEPART</span>
            <span className="date-tab__value">{formatDayMonth(search.departDate)}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={target === 'return'}
            className={`date-tab ${target === 'return' ? 'is-active' : ''}`}
            onClick={() => changeTarget('return')}
          >
            <span className="date-tab__label">RETURN</span>
            <span className="date-tab__value">{formatDayMonth(search.returnDate)}</span>
          </button>
        </div>
      )}

      <div className="preset-row" role="group" aria-label="Quick date presets">
        {presets.map((days) => {
          const baseIso = target === 'depart' ? todayIso : search.departDate;
          const presetIso = toISODate(addDays(fromISODate(baseIso), days));
          const active = (target === 'depart' ? search.departDate : search.returnDate) === presetIso;
          return (
            <button
              key={days}
              type="button"
              className={`preset-chip ${active ? 'is-active' : ''}`}
              disabled={target === 'return' && presetIso <= search.departDate}
              onClick={() => applyPreset(days)}
            >
              {target === 'depart' ? `+${days} days` : `${days} days after`}
            </button>
          );
        })}
      </div>

      <div className="calendar">
        <div className="calendar__head">
          <button
            type="button"
            className="icon-button icon-button--sm"
            aria-label="Previous month"
            disabled={!canGoPrev}
            onClick={() => shiftCursor(-1)}
          >
            <Icon name="chevron-left" size={17} strokeWidth={1.9} />
          </button>
          <span className="calendar__month" aria-live="polite">
            {formatMonthYear(cursor)}
          </span>
          <button
            type="button"
            className="icon-button icon-button--sm"
            aria-label="Next month"
            disabled={!canGoNext}
            onClick={() => shiftCursor(1)}
          >
            <Icon name="chevron-right" size={17} strokeWidth={1.9} />
          </button>
        </div>

        <div className="calendar__weekdays" aria-hidden="true">
          {weekdays.map((label, index) => (
            <span key={`${label}-${index}`} className="calendar__weekday">
              {label}
            </span>
          ))}
        </div>

        <div className="calendar__grid" role="grid" aria-label={formatMonthYear(cursor)}>
          {cells.map((date, index) => {
            if (!date) return <span key={`empty-${index}`} className="calendar__empty" aria-hidden="true" />;
            const iso = toISODate(date);
            const isDepart = iso === search.departDate;
            const isReturn = isRound && iso === search.returnDate;
            const isEndpoint = isDepart || isReturn;
            const inRange = isRound && iso > search.departDate && iso < search.returnDate;
            const disabled =
              iso < minIso ||
              iso > maxIso ||
              (target === 'return' && iso <= search.departDate) ||
              (target === 'depart' && isRound && isReturn);
            const isToday = iso === todayIso;

            return (
              <button
                key={iso}
                type="button"
                role="gridcell"
                className={`calendar__day ${isEndpoint ? 'is-selected' : ''} ${inRange ? 'is-in-range' : ''} ${
                  isToday ? 'is-today' : ''
                } ${target === 'return' && isDepart ? 'is-origin' : ''}`}
                disabled={disabled}
                aria-label={`${formatDayMonth(iso)}${isDepart ? ', departure' : ''}${isReturn ? ', return' : ''}`}
                aria-pressed={target === 'depart' ? isDepart : isReturn}
                aria-current={isToday ? 'date' : undefined}
                onClick={() => handleDay(iso)}
              >
                {isEndpoint && (
                  <motion.span
                    layoutId="calendar-selected"
                    className="calendar__day-thumb"
                    transition={{ type: 'spring', stiffness: 520, damping: 36, mass: 0.7 }}
                  />
                )}
                <span className="calendar__day-num">{date.getDate()}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="calendar__hint" aria-live="polite">
        <Icon name="info" size={13} />
        {hint ??
          (target === 'depart'
            ? 'Fares are forecast 14 days out from tomorrow — pick a date close to the cheapest day.'
            : 'Return fares are included in the round-trip price on the next screen.')}
      </p>
    </Sheet>
  );
}

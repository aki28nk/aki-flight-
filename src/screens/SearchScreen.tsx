import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../state/AppContext';
import { WorldHeroMap } from '../components/WorldHeroMap';
import { SegmentedControl } from '../components/SegmentedControl';
import { AirportFields } from '../components/AirportFields';
import { Icon } from '../components/Icon';
import { DatePickerSheet } from '../components/DatePickerSheet';
import { PassengersSheet } from '../components/PassengersSheet';
import { ClassSheet } from '../components/ClassSheet';
import { diffCalendarDays, formatDayMonth, formatWeekday } from '../utils/dates';
import type { TripType } from '../services/fares/types';

type SheetId = 'none' | 'depart' | 'return' | 'passengers' | 'class';

export function SearchScreen() {
  const { state, updateSearch, searchRoute, showToast, setTab } = useApp();
  const { search } = state;
  const [sheet, setSheet] = useState<SheetId>('none');
  const [launching, setLaunching] = useState(false);

  const isRound = search.tripType === 'round';

  const tripTypeOptions: { value: TripType; label: string }[] = [
    { value: 'round', label: 'Round Trip' },
    { value: 'oneway', label: 'One Way' },
  ];

  const handleSearch = () => {
    if (!search.fromAirport || !search.toAirport) { showToast('Pick both airports to search flights'); return; }
    if (search.fromAirport === search.toAirport) { showToast('Origin and destination must be different'); return; }
    setLaunching(true);
    window.setTimeout(() => {
      setLaunching(false);
      searchRoute(search.fromAirport!, search.toAirport!);
    }, 950);
  };

  const returnNights = () => {
    const n = diffCalendarDays(search.departDate, search.returnDate);
    return n > 0 ? ` · ${n} ${n === 1 ? 'night' : 'nights'}` : '';
  };

  return (
    <div className="screen search-screen">
      <header className="topbar">
        <div className="brand" aria-label="Vaanam : Flight Tracker">
          <span className="brand__mark" aria-hidden="true"><Icon name="globe" size={16} strokeWidth={1.8} /></span>
          <span className="brand__text">
            <span className="brand__name">VAANAM</span>
            <span className="brand__sep" aria-hidden="true">:</span>
            <span className="brand__sub">FLIGHT TRACKER</span>
          </span>
        </div>
        <button type="button" className="icon-button" aria-label="Open settings" onClick={() => setTab('settings')}>
          <Icon name="settings" size={18} strokeWidth={1.7} />
        </button>
      </header>

      <div className="screen__scroll search-scroll">
        <section className="search-intro">
          <span className="eyebrow"><span className="eyebrow__pulse" aria-hidden="true" />REAL-TIME FLIGHT TRACKING</span>
          <h1 className="search-title">Where to <span className="search-title__accent">next?</span></h1>
          <p className="search-sub">Search flights, compare fares, and track live planes on a real map.</p>
        </section>

        <WorldHeroMap />

        <section className="search-form" aria-label="Flight search">
          <SegmentedControl options={tripTypeOptions} value={search.tripType} onChange={(value) => updateSearch({ tripType: value })} layoutId="trip-type-thumb" ariaLabel="Trip type" className="search-form__segmented" />
          <AirportFields />

          <div className="stops-row" role="group" aria-label="Stops">
            {([
              { id: 'any', label: 'Any stops' },
              { id: 'nonstop', label: 'Nonstop' },
              { id: '1stop', label: '1 stop' },
            ] as const).map((opt) => (
              <button key={opt.id} type="button" className={`stop-chip ${search.stops === opt.id ? 'is-active' : ''}`} onClick={() => updateSearch({ stops: opt.id })}>
                {opt.label}
              </button>
            ))}
          </div>

          <div className="trip-grid">
            <motion.button type="button" className="trip-cell" whileTap={{ scale: 0.975 }} onClick={() => setSheet('depart')}>
              <span className="trip-cell__top"><span className="trip-cell__label">DEPART</span><Icon name="calendar" size={15} strokeWidth={1.8} className="trip-cell__icon" /></span>
              <span className="trip-cell__value">{formatDayMonth(search.departDate)}</span>
              <span className="trip-cell__sub">{formatWeekday(search.departDate)}</span>
            </motion.button>

            <motion.button type="button" className={`trip-cell ${!isRound ? 'is-muted' : ''}`} whileTap={{ scale: 0.975 }} onClick={() => { if (!isRound) updateSearch({ tripType: 'round' }); setSheet('return'); }}>
              <span className="trip-cell__top"><span className="trip-cell__label">RETURN</span><Icon name="calendar" size={15} strokeWidth={1.8} className="trip-cell__icon" /></span>
              <span className="trip-cell__value">{isRound ? formatDayMonth(search.returnDate) : 'One way'}</span>
              <span className="trip-cell__sub">{isRound ? `${formatWeekday(search.returnDate)}${returnNights()}` : 'Tap to add return'}</span>
            </motion.button>

            <motion.button type="button" className="trip-cell" whileTap={{ scale: 0.975 }} onClick={() => setSheet('passengers')}>
              <span className="trip-cell__top"><span className="trip-cell__label">PASSENGERS</span><Icon name="passengers" size={15} strokeWidth={1.8} className="trip-cell__icon" /></span>
              <span className="trip-cell__value">{search.passengers} {search.passengers === 1 ? 'Adult' : 'Adults'}</span>
              <span className="trip-cell__sub">Per-adult fares</span>
            </motion.button>

            <motion.button type="button" className="trip-cell" whileTap={{ scale: 0.975 }} onClick={() => setSheet('class')}>
              <span className="trip-cell__top"><span className="trip-cell__label">CLASS</span><Icon name="seat" size={15} strokeWidth={1.8} className="trip-cell__icon" /></span>
              <span className="trip-cell__value">{search.cabin}</span>
              <span className="trip-cell__sub">{search.cabin === 'Economy' ? 'Best value' : search.cabin === 'Business' ? 'Extra comfort' : 'Premium'}</span>
            </motion.button>
          </div>

          <motion.button type="button" className="button-primary button-primary--cta" onClick={handleSearch} whileTap={{ scale: 0.98 }} transition={{ type: 'spring', stiffness: 520, damping: 30 }}>
            <span className="button-primary__label">{launching ? 'SEARCHING…' : 'SEARCH FLIGHTS'}</span>
            <span className="button-primary__icon" aria-hidden="true"><Icon name="arrow-right" size={18} strokeWidth={2.2} /></span>
          </motion.button>
        </section>

        <p className="search-footnote"><Icon name="info" size={12} />Live ADS-B aircraft + verified fares when available; estimates only if a source is offline.</p>
      </div>

      <AnimatePresence>
        {launching && (
          <motion.div className="search-launch" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="search-launch__plane" initial={{ x: '-30vw', y: 0, rotate: 90 }} animate={{ x: '120vw', y: 0, rotate: 90 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
              <Icon name="plane" size={42} />
            </motion.div>
            <div className="search-launch__trail" />
          </motion.div>
        )}
      </AnimatePresence>

      <DatePickerSheet open={sheet === 'depart' || sheet === 'return'} initialTarget={sheet === 'return' ? 'return' : 'depart'} onClose={() => setSheet('none')} />
      <PassengersSheet open={sheet === 'passengers'} onClose={() => setSheet('none')} />
      <ClassSheet open={sheet === 'class'} onClose={() => setSheet('none')} />
    </div>
  );
}

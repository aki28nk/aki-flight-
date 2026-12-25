import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../state/AppContext';
import { WorldHeroMap } from '../components/WorldHeroMap';
import { SegmentedControl } from '../components/SegmentedControl';
import { AirportFields } from '../components/AirportFields';
import { Icon } from '../components/Icon';
import { DatePickerSheet } from '../components/DatePickerSheet';
import { PassengersSheet } from '../components/PassengersSheet';
import { ClassSheet } from '../components/ClassSheet';
import { SettingsSheet } from '../components/SettingsSheet';
import { getRouteProfile } from '../data/mockFares';
import { diffCalendarDays, formatDayMonth, formatWeekday } from '../utils/dates';
import { formatINR } from '../utils/format';
import type { TripType } from '../services/fares/types';

type SheetId = 'none' | 'depart' | 'return' | 'passengers' | 'class' | 'settings';

const QUICK_ROUTE_SEEDS: { from: string; to: string }[] = [
  { from: 'MAA', to: 'LHR' },
  { from: 'BLR', to: 'DXB' },
  { from: 'MAA', to: 'SIN' },
  { from: 'BOM', to: 'JFK' },
];

function greetingForHour(hour: number): string {
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function returnNights(departIso: string, returnIso: string): string {
  const nights = diffCalendarDays(departIso, returnIso);
  if (nights <= 0) return '';
  return ` · ${nights} ${nights === 1 ? 'night' : 'nights'}`;
}

const CABIN_TAGLINE: Record<string, string> = {
  Economy: 'Standard · Best value',
  Business: 'Lie-flat · Lounge',
  First: 'Private suite',
};

export function SearchScreen() {
  const { state, updateSearch, searchRoute, showToast } = useApp();
  const { search } = state;
  const [sheet, setSheet] = useState<SheetId>('none');

  const greeting = useMemo(() => greetingForHour(new Date().getHours()), []);
  const isRound = search.tripType === 'round';

  const quickRoutes = useMemo(
    () =>
      QUICK_ROUTE_SEEDS.map((seed) => {
        const profile = getRouteProfile(seed.from, seed.to);
        return { ...seed, label: `${seed.from} → ${seed.to}`, fare: profile.currentFareINR };
      }),
    [],
  );

  const tripTypeOptions: { value: TripType; label: string }[] = [
    { value: 'round', label: 'Round Trip' },
    { value: 'oneway', label: 'One Way' },
  ];

  const handleSearch = () => {
    if (!search.fromAirport || !search.toAirport) {
      showToast('Pick both airports to search flights');
      return;
    }
    if (search.fromAirport === search.toAirport) {
      showToast('Origin and destination must be different');
      return;
    }
    searchRoute(search.fromAirport, search.toAirport);
  };

  const openReturn = () => {
    if (!isRound) updateSearch({ tripType: 'round' });
    setSheet('return');
  };

  const handleQuickRoute = (from: string, to: string) => {
    searchRoute(from, to, { cabin: search.cabin, passengers: search.passengers, tripType: search.tripType });
  };

  return (
    <div className="screen search-screen">
      <header className="topbar">
        <div className="brand" aria-label="Vaanam : Flight Tracker">
          <span className="brand__mark" aria-hidden="true">
            <Icon name="globe" size={16} strokeWidth={1.8} />
          </span>
          <span className="brand__text">
            <span className="brand__name">VAANAM</span>
            <span className="brand__sep" aria-hidden="true">
              :
            </span>
            <span className="brand__sub">FLIGHT TRACKER</span>
          </span>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Open settings"
          onClick={() => setSheet('settings')}
        >
          <Icon name="settings" size={18} strokeWidth={1.7} />
        </button>
      </header>

      <div className="screen__scroll search-scroll">
        <section className="search-intro">
          <span className="eyebrow">
            <span className="eyebrow__pulse" aria-hidden="true" />
            {greeting} · SKY VIEW
          </span>
          <h1 className="search-title">
            Where to <span className="search-title__accent">next?</span>
          </h1>
          <p className="search-sub">Any city in. Nearest airport out. Fares forecast 14 days ahead.</p>
        </section>

        <WorldHeroMap />

        <section className="search-form" aria-label="Flight search">
          <SegmentedControl
            options={tripTypeOptions}
            value={search.tripType}
            onChange={(value) => updateSearch({ tripType: value })}
            layoutId="trip-type-thumb"
            ariaLabel="Trip type"
            className="search-form__segmented"
          />

          <AirportFields />

          <div className="trip-grid">
            <motion.button
              type="button"
              className="trip-cell"
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              onClick={() => setSheet('depart')}
              aria-label={`Depart date ${search.departDate}. Change departure date`}
            >
              <span className="trip-cell__top">
                <span className="trip-cell__label">DEPART</span>
                <Icon name="calendar" size={15} strokeWidth={1.8} className="trip-cell__icon" />
              </span>
              <span className="trip-cell__value">{formatDayMonth(search.departDate)}</span>
              <span className="trip-cell__sub">{formatWeekday(search.departDate)}</span>
            </motion.button>

            <motion.button
              type="button"
              className={`trip-cell ${!isRound ? 'is-muted' : ''}`}
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              onClick={openReturn}
              aria-label={isRound ? `Return date ${search.returnDate}. Change return date` : 'Add a return date'}
            >
              <span className="trip-cell__top">
                <span className="trip-cell__label">RETURN</span>
                <Icon name="calendar" size={15} strokeWidth={1.8} className="trip-cell__icon" />
              </span>
              <span className="trip-cell__value">{isRound ? formatDayMonth(search.returnDate) : 'One way'}</span>
              <span className="trip-cell__sub">
                {isRound
                  ? `${formatWeekday(search.returnDate)}${returnNights(search.departDate, search.returnDate)}`
                  : 'Tap to add return'}
              </span>
            </motion.button>

            <motion.button
              type="button"
              className="trip-cell"
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              onClick={() => setSheet('passengers')}
              aria-label={`${search.passengers} ${search.passengers === 1 ? 'adult' : 'adults'}. Change passengers`}
            >
              <span className="trip-cell__top">
                <span className="trip-cell__label">PASSENGERS</span>
                <Icon name="passengers" size={15} strokeWidth={1.8} className="trip-cell__icon" />
              </span>
              <span className="trip-cell__value">
                {search.passengers} {search.passengers === 1 ? 'Adult' : 'Adults'}
              </span>
              <span className="trip-cell__sub">Per-adult fares</span>
            </motion.button>

            <motion.button
              type="button"
              className="trip-cell"
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              onClick={() => setSheet('class')}
              aria-label={`${search.cabin} class. Change cabin`}
            >
              <span className="trip-cell__top">
                <span className="trip-cell__label">CLASS</span>
                <Icon name="seat" size={15} strokeWidth={1.8} className="trip-cell__icon" />
              </span>
              <span className="trip-cell__value">{search.cabin}</span>
              <span className="trip-cell__sub">{CABIN_TAGLINE[search.cabin]}</span>
            </motion.button>
          </div>

          <motion.button
            type="button"
            className="button-primary button-primary--cta"
            onClick={handleSearch}
            whileTap={{ scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 520, damping: 30 }}
          >
            <span className="button-primary__label">SEARCH FLIGHTS</span>
            <span className="button-primary__icon" aria-hidden="true">
              <Icon name="arrow-right" size={18} strokeWidth={2.2} />
            </span>
          </motion.button>
        </section>

        <section className="quick-routes" aria-label="Trending routes">
          <div className="section-head">
            <span className="section-label">TRENDING ROUTES</span>
            <span className="section-hint">One tap to compare fares</span>
          </div>
          <div className="quick-routes__row">
            {quickRoutes.map((route) => {
              const active = search.fromAirport === route.from && search.toAirport === route.to;
              return (
                <button
                  key={route.label}
                  type="button"
                  className={`route-chip ${active ? 'is-active' : ''}`}
                  onClick={() => handleQuickRoute(route.from, route.to)}
                  aria-label={`Search ${route.from} to ${route.to}, fares from ${formatINR(route.fare)}`}
                >
                  <span className="route-chip__route">{route.label}</span>
                  <span className="route-chip__fare">from {formatINR(route.fare)}</span>
                  <Icon name="arrow-up-right" size={13} strokeWidth={2} className="route-chip__arrow" />
                </button>
              );
            })}
          </div>
        </section>

        <p className="search-footnote">
          <Icon name="info" size={12} />
          Demo fares by default — add API keys in <code>.env</code> for live data.
        </p>
      </div>

      <DatePickerSheet
        open={sheet === 'depart' || sheet === 'return'}
        initialTarget={sheet === 'return' ? 'return' : 'depart'}
        onClose={() => setSheet('none')}
      />
      <PassengersSheet open={sheet === 'passengers'} onClose={() => setSheet('none')} />
      <ClassSheet open={sheet === 'class'} onClose={() => setSheet('none')} />
      <SettingsSheet open={sheet === 'settings'} onClose={() => setSheet('none')} />
    </div>
  );
}

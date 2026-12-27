import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../state/AppContext';
import { ForecastChart } from '../components/ForecastChart';
import { AirlineLogo } from '../components/AirlineLogo';
import { Icon } from '../components/Icon';
import { FareDetailSheet } from '../components/FareDetailSheet';
import { formatMinutes, formatWeekday } from '../utils/dates';
import type { AirlineOffer } from '../services/fares/types';
import { formatMoney } from '../services/currency/currencyService';

function stopLabel(offer: AirlineOffer): string {
  if (offer.stops === 0) return 'Direct';
  if (offer.stops === 1) return offer.via ? `1 Stop · ${offer.via}` : '1 Stop';
  return `${offer.stops} Stops${offer.via ? ` · ${offer.via}` : ''}`;
}

export function PricesScreen() {
  const { state, fare, setTab, addWatchedRoute, showToast, rates } = useApp();
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const [detailOfferId, setDetailOfferId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'price' | 'duration' | 'departure'>('price');
  const [filterStops, setFilterStops] = useState<'any' | 'nonstop' | '1stop'>('any');

  useEffect(() => { setActiveDate(fare?.cheapestDay.date ?? null); }, [fare?.origin, fare?.destination, fare?.departDate, fare?.cabin, fare?.tripType]);

  if (!fare) {
    return (
      <div className="screen prices-screen">
        <header className="topbar prices-topbar"><div className="prices-heading"><span className="eyebrow">FARE INTELLIGENCE</span><h1 className="prices-title">PRICES &amp; TRENDS</h1></div></header>
        <div className="screen__scroll prices-scroll">
          <div className="empty-state">
            <span className="empty-state__icon"><Icon name="prices" size={22} /></span>
            <span className="empty-state__title">No route selected</span>
            <span className="empty-state__desc">Pick origin and destination on Search to compare fares and see the 14-day forecast.</span>
            <button type="button" className="button-primary" onClick={() => setTab('search')}>GO TO SEARCH</button>
          </div>
        </div>
      </div>
    );
  }

  const cheapestDate = fare.cheapestDay.date;
  const activeDay = fare.forecast.find((day) => day.date === (activeDate ?? cheapestDate)) ?? fare.cheapestDay;
  const delta = activeDay.price - fare.currentFare;
  const isCheapestDay = activeDay.date === cheapestDate;
  const isWatched = state.watched.some((item) => item.origin === fare.origin && item.destination === fare.destination);
  const detailOffer = fare.airlines.find((offer) => offer.id === detailOfferId) ?? null;

  const visibleOffers = fare.airlines
    .filter((o) => filterStops === 'any' ? true : filterStops === 'nonstop' ? o.stops === 0 : o.stops <= 1)
    .slice()
    .sort((a, b) => sortBy === 'price' ? a.price - b.price : sortBy === 'duration' ? a.durationMin - b.durationMin : a.departTime.localeCompare(b.departTime));

  const handleWatchRoute = () => {
    if (isWatched) { setTab('alerts'); return; }
    addWatchedRoute(fare.origin, fare.destination, fare.currentFare, 'watching');
    showToast(`Watching ${fare.origin} → ${fare.destination}`);
  };

  const isLive = fare.meta.source === 'live';
  const sourceLabel = isLive ? 'LIVE' : fare.meta.source === 'mock-fallback' ? 'FALLBACK' : 'ESTIMATE';
  const passengersLabel = `${fare.passengers} ${fare.passengers === 1 ? 'adult' : 'adults'}`;
  const tripLabel = fare.tripType === 'round' ? 'Round trip' : 'One way';

  return (
    <div className="screen prices-screen">
      <header className="topbar prices-topbar">
        <div className="prices-heading">
          <span className="eyebrow">FARE INTELLIGENCE</span>
          <h1 className="prices-title" aria-label={`${fare.origin} to ${fare.destination}, prices and trends`}>
            {fare.origin} <span className="prices-title__arrow">→</span> {fare.destination} <span className="prices-title__dot">•</span> PRICES &amp; TRENDS
          </h1>
        </div>
        <span className={`source-chip ${isLive ? 'is-live' : ''}`} title={fare.meta.notice ? `${fare.meta.provider} — ${fare.meta.notice}` : fare.meta.provider}>
          <span className="source-chip__dot" aria-hidden="true" />{sourceLabel}
        </span>
      </header>

      <div className="screen__scroll prices-scroll">
        <section className="fare-summary" aria-label="Current fare summary">
          <div className="fare-summary__glow" aria-hidden="true" />
          <div className="fare-summary__top">
            <span className="section-label">BEST CURRENT FARE</span>
            <span className="fare-summary__trip">{tripLabel} · {fare.cabin} · {passengersLabel}</span>
          </div>

          <div className="fare-summary__price-row">
            <div className="fare-summary__price">
              <span className="fare-summary__amount dot-matrix">{formatMoney(fare.currentFare, state.currency, rates)}</span>
            </div>
            <span className="fare-summary__usd">{state.currency !== 'INR' ? `₹${fare.currentFare.toLocaleString('en-IN')}` : `$${fare.currentFareUsd.toLocaleString('en-US')}`}</span>
          </div>

          <div className="fare-summary__sub">
            <span>{formatMoney(fare.currentFare, state.currency, rates)} per adult</span>
            <span className="fare-summary__bullet" aria-hidden="true">•</span>
            <span>{fare.distanceKm.toLocaleString('en-IN')} km</span>
            <span className="fare-summary__bullet" aria-hidden="true">•</span>
            <span>{fare.departDate}</span>
          </div>

          <div className="fare-badge" role="status">
            <span className="fare-badge__star" aria-hidden="true">★</span>
            <span className="fare-badge__text">{fare.badge.replace(/^★\s*/, '')}</span>
          </div>
        </section>

        <section className="card forecast-card" aria-label="14 day fare forecast">
          <header className="forecast-card__head">
            <div className="forecast-card__titles">
              <span className="section-label">14-DAY FORECAST</span>
              <span className="forecast-card__range">
                {isLive ? `${fare.forecast.filter((d) => !d.estimated).length}/${fare.forecast.length} observed days` : 'Tap a day to compare'}
              </span>
            </div>
            <div className="forecast-card__avg"><span>AVG</span><strong>{formatMoney(fare.averageFare, state.currency, rates)}</strong></div>
          </header>

          <ForecastChart days={fare.forecast} activeDate={activeDay.date} onActiveDateChange={setActiveDate} />

          <div className="forecast-detail" aria-live="polite">
            <div className="forecast-detail__date">
              <span className="forecast-detail__day dot-matrix">{activeDay.date}</span>
              <span className="forecast-detail__weekday">{formatWeekday(activeDay.date)}{isCheapestDay ? ' · Cheapest day' : ''}{activeDay.estimated ? ' · Estimated' : ''}</span>
            </div>
            <div className="forecast-detail__figures">
              <span className="forecast-detail__amount">{formatMoney(activeDay.price, state.currency, rates)}</span>
              <span className={`forecast-detail__delta ${delta < 0 ? 'is-save' : delta > 0 ? 'is-over' : ''}`}>
                <Icon name={delta > 0 ? 'trend-up' : 'trend-down'} size={12} strokeWidth={2} />
                {delta < 0 ? `Saves ${formatMoney(Math.abs(delta), state.currency, rates)}` : delta > 0 ? `${formatMoney(delta, state.currency, rates)} more` : 'Same as current'}
              </span>
            </div>
          </div>
          {fare.meta.notice && <p className="forecast-card__note">{fare.meta.notice}</p>}
        </section>

        <motion.button type="button" className={`watch-route-button ${isWatched ? 'is-watched' : ''}`} whileTap={{ scale: 0.985 }} onClick={handleWatchRoute}>
          <span className="watch-route-button__icon"><Icon name={isWatched ? 'check' : 'bell'} size={16} strokeWidth={2} /></span>
          <span className="watch-route-button__copy">
            <span className="watch-route-button__title">{isWatched ? 'WATCHING THIS ROUTE' : 'WATCH THIS ROUTE'}</span>
            <span className="watch-route-button__sub">{isWatched ? 'Saved to Alerts · tap to manage' : 'Get alerts for this route'}</span>
          </span>
          <Icon name="chevron-right" size={16} strokeWidth={1.9} className="watch-route-button__arrow" />
        </motion.button>

        <section className="airlines-section" aria-label="Available flights">
          <div className="section-head">
            <span className="section-label">FLIGHTS · {visibleOffers.length} OPTIONS</span>
            <span className="section-hint">Per adult</span>
          </div>

          <div className="filters-row">
            <div className="filter-group">
              <span className="filter-label">Sort</span>
              {([['price','Price'],['duration','Duration'],['departure','Departure']] as const).map(([id,label]) => (
                <button key={id} type="button" className={`filter-chip ${sortBy===id?'is-active':''}`} onClick={() => setSortBy(id)}>{label}</button>
              ))}
            </div>
            <div className="filter-group">
              <span className="filter-label">Stops</span>
              {([['any','Any'],['nonstop','Nonstop'],['1stop','≤1 stop']] as const).map(([id,label]) => (
                <button key={id} type="button" className={`filter-chip ${filterStops===id?'is-active':''}`} onClick={() => setFilterStops(id)}>{label}</button>
              ))}
            </div>
          </div>

          <div className="offer-list">
            {visibleOffers.map((offer) => (
              <article key={offer.id} className={`offer-card ${offer.tag === 'CHEAPEST' ? 'is-cheapest' : ''}`}>
                <button type="button" className="offer-card__main" onClick={() => setDetailOfferId(offer.id)}>
                  <div className="offer-card__head">
                    <div className="offer-card__identity">
                      <span className="offer-card__airline">{offer.airlineName.toUpperCase()}<span className="offer-card__sep" aria-hidden="true"> • </span><span className="offer-card__flight">{offer.flightNumber}</span></span>
                      <span className="offer-card__meta"><span>{stopLabel(offer)}</span><span className="meta-dot" aria-hidden="true" /><span>{formatMinutes(offer.durationMin)}</span>{offer.tag && <span className={`tag ${offer.tag === 'CHEAPEST' ? 'tag--solid' : 'tag--outline'}`}>{offer.tag}</span>}</span>
                    </div>
                    <AirlineLogo logo={offer.logo} code={offer.airlineCode} size="md" />
                  </div>
                  <div className="offer-card__times">
                    <div className="offer-time"><span className="offer-time__clock">{offer.departTime}</span><span className="offer-time__code">{offer.origin}</span></div>
                    <div className="offer-track" aria-hidden="true"><span className="offer-track__line" /><span className="offer-track__plane"><Icon name="plane" size={11} /></span><span className="offer-track__line" /></div>
                    <div className="offer-time offer-time--right"><span className="offer-time__clock">{offer.arriveTime}{offer.arriveDayOffset > 0 && <sup className="offer-time__plus">+{offer.arriveDayOffset}</sup>}</span><span className="offer-time__code">{offer.destination}</span></div>
                  </div>
                </button>
                <footer className="offer-card__foot">
                  <div className="offer-price"><span className="offer-price__value">{formatMoney(offer.price, state.currency, rates)}</span><span className="offer-price__per">Per Adult</span></div>
                  <div className="offer-card__actions"><span className="offer-card__fact">{offer.priceVerified ? 'Verified live fare' : offer.onTimePct > 0 ? `${offer.aircraft} · ${offer.onTimePct}% on time` : offer.aircraft}</span><button type="button" className="offer-card__details" onClick={() => setDetailOfferId(offer.id)}>DETAILS <Icon name="chevron-right" size={14} /></button></div>
                </footer>
              </article>
            ))}
            {visibleOffers.length === 0 && <div className="empty-state empty-state--compact"><span className="empty-state__title">No flights match filters</span><span className="empty-state__desc">Try changing stops or sort.</span></div>}
          </div>
        </section>
      </div>

      <FareDetailSheet offer={detailOffer} open={Boolean(detailOffer)} onClose={() => setDetailOfferId(null)} />
    </div>
  );
}

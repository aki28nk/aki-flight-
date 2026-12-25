import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../state/AppContext';
import { ForecastChart } from '../components/ForecastChart';
import { AirlineLogo } from '../components/AirlineLogo';
import { Icon } from '../components/Icon';
import { FareDetailSheet } from '../components/FareDetailSheet';
import { formatCompactNumber, formatINR, formatUSD } from '../utils/format';
import {
  formatDayMonthUpper,
  formatMinutes,
  formatWeekday,
  relativeTimeFromNow,
} from '../utils/dates';
import type { AirlineOffer } from '../services/fares/types';

function stopLabel(offer: AirlineOffer): string {
  if (offer.stops === 0) return 'Direct';
  if (offer.stops === 1) return offer.via ? `1 Stop · ${offer.via}` : '1 Stop';
  return `${offer.stops} Stops${offer.via ? ` · ${offer.via}` : ''}`;
}

export function PricesScreen() {
  const { state, fare, setTab, addWatchedRoute, showToast } = useApp();
  const [activeDate, setActiveDate] = useState(fare.cheapestDay.date);
  const [detailOfferId, setDetailOfferId] = useState<string | null>(null);

  const cheapestDate = fare.cheapestDay.date;
  useEffect(() => {
    setActiveDate(cheapestDate);
  }, [cheapestDate, fare.origin, fare.destination, fare.cabin, fare.departDate, fare.tripType]);

  const activeDay = fare.forecast.find((day) => day.date === activeDate) ?? fare.cheapestDay;
  const delta = activeDay.price - fare.currentFare;
  const isCheapestDay = activeDay.date === cheapestDate;
  const isWatched = state.watched.some(
    (item) => item.origin === fare.origin && item.destination === fare.destination,
  );
  const detailOffer = fare.airlines.find((offer) => offer.id === detailOfferId) ?? null;

  const deltaText =
    delta < 0
      ? `Saves ${formatINR(Math.abs(delta))} vs current fare`
      : delta > 0
        ? `${formatINR(delta)} above current fare`
        : 'Same as the current fare';

  const handleWatchRoute = () => {
    if (isWatched) {
      setTab('alerts');
      return;
    }
    addWatchedRoute(fare.origin, fare.destination, fare.currentFare, 'watching');
    showToast(`Watching ${fare.origin} → ${fare.destination} · we’ll flag price drops`);
  };

  const isLive = fare.meta.source === 'live';
  const sourceLabel = isLive ? 'LIVE' : fare.meta.source === 'mock-fallback' ? 'FALLBACK' : 'DEMO';
  const passengersLabel = `${fare.passengers} ${fare.passengers === 1 ? 'adult' : 'adults'}`;
  const tripLabel = fare.tripType === 'round' ? 'Round trip' : 'One way';

  return (
    <div className="screen prices-screen">
      <header className="topbar prices-topbar">
        <div className="prices-heading">
          <span className="eyebrow">FARE INTELLIGENCE</span>
          <h1 className="prices-title" aria-label={`${fare.origin} to ${fare.destination}, prices and trends`}>
            {fare.origin} <span className="prices-title__arrow">→</span> {fare.destination}{' '}
            <span className="prices-title__dot">•</span> PRICES &amp; TRENDS
          </h1>
        </div>
        <span
          className={`source-chip ${isLive ? 'is-live' : ''}`}
          title={`Data source: ${fare.meta.provider}`}
        >
          <span className="source-chip__dot" aria-hidden="true" />
          {sourceLabel}
        </span>
      </header>

      <div className="screen__scroll prices-scroll">
        <section className="fare-summary" aria-label="Current fare summary">
          <div className="fare-summary__glow" aria-hidden="true" />
          <div className="fare-summary__top">
            <span className="section-label">CURRENT FARE</span>
            <span className="fare-summary__trip">
              {tripLabel} · {fare.cabin} · {passengersLabel}
            </span>
          </div>

          <div className="fare-summary__price-row">
            <div className="fare-summary__price" aria-label={`${formatINR(fare.currentFare)} or ${formatUSD(fare.currentFareUsd)}`}>
              <span className="fare-summary__currency" aria-hidden="true">
                ₹
              </span>
              <span className="fare-summary__amount dot-matrix" aria-hidden="true">
                {formatCompactNumber(fare.currentFare)}
              </span>
            </div>
            <span className="fare-summary__usd">({formatUSD(fare.currentFareUsd)})</span>
          </div>

          <div className="fare-summary__sub">
            <span>{formatINR(fare.currentFare)} per adult</span>
            <span className="fare-summary__bullet" aria-hidden="true">
              •
            </span>
            <span>{fare.distanceKm.toLocaleString('en-IN')} km</span>
            <span className="fare-summary__bullet" aria-hidden="true">
              •
            </span>
            <span>{formatDayMonthUpper(fare.departDate)}</span>
          </div>

          <div className="fare-badge" role="status">
            <span className="fare-badge__star" aria-hidden="true">
              ★
            </span>
            <span className="fare-badge__text">{fare.badge.replace(/^★\s*/, '')}</span>
          </div>
        </section>

        <section className="card forecast-card" aria-label="14 day fare forecast">
          <header className="forecast-card__head">
            <div className="forecast-card__titles">
              <span className="section-label">14-DAY FORECAST</span>
              <span className="forecast-card__range">
                {formatDayMonthUpper(fare.forecast[0].date)} — {formatDayMonthUpper(fare.forecast[fare.forecast.length - 1].date)}
              </span>
            </div>
            <div className="forecast-card__avg">
              <span>AVG</span>
              <strong>{formatINR(fare.averageFare)}</strong>
            </div>
          </header>

          <ForecastChart days={fare.forecast} activeDate={activeDate} onActiveDateChange={setActiveDate} />

          <div className="forecast-detail" aria-live="polite">
            <div className="forecast-detail__date">
              <span className="forecast-detail__day dot-matrix">{formatDayMonthUpper(activeDay.date)}</span>
              <span className="forecast-detail__weekday">
                {formatWeekday(activeDay.date)}
                {isCheapestDay ? ' · Cheapest day' : ''}
              </span>
            </div>
            <div className="forecast-detail__figures">
              <span className="forecast-detail__amount">{formatINR(activeDay.price)}</span>
              <span className={`forecast-detail__delta ${delta < 0 ? 'is-save' : delta > 0 ? 'is-over' : ''}`}>
                <Icon name={delta > 0 ? 'trend-up' : 'trend-down'} size={12} strokeWidth={2} />
                {deltaText}
              </span>
            </div>
          </div>
        </section>

        <motion.button
          type="button"
          className={`watch-route-button ${isWatched ? 'is-watched' : ''}`}
          whileTap={{ scale: 0.985 }}
          transition={{ type: 'spring', stiffness: 520, damping: 32 }}
          onClick={handleWatchRoute}
        >
          <span className="watch-route-button__icon">
            <Icon name={isWatched ? 'check' : 'bell'} size={16} strokeWidth={2} />
          </span>
          <span className="watch-route-button__copy">
            <span className="watch-route-button__title">
              {isWatched ? 'WATCHING THIS ROUTE' : 'WATCH THIS ROUTE'}
            </span>
            <span className="watch-route-button__sub">
              {isWatched
                ? 'Saved to Watched Flights · tap to manage alerts'
                : 'Get alerted when this fare drops'}
            </span>
          </span>
          <Icon name="chevron-right" size={16} strokeWidth={1.9} className="watch-route-button__arrow" />
        </motion.button>

        <section className="airlines-section" aria-label="Available flights">
          <div className="section-head">
            <span className="section-label">FLIGHTS · {fare.airlines.length} OPTIONS</span>
            <span className="section-hint">Sorted by price · per adult</span>
          </div>

          <div className="offer-list">
            {fare.airlines.map((offer) => (
              <article key={offer.id} className={`offer-card ${offer.tag === 'CHEAPEST' ? 'is-cheapest' : ''}`}>
                <button
                  type="button"
                  className="offer-card__main"
                  onClick={() => setDetailOfferId(offer.id)}
                  aria-label={`${offer.airlineName} ${offer.flightNumber}, ${stopLabel(offer)}, ${formatMinutes(
                    offer.durationMin,
                  )}, ${formatINR(offer.price)} per adult. View fare details.`}
                >
                  <div className="offer-card__head">
                    <div className="offer-card__identity">
                      <span className="offer-card__airline">
                        {offer.airlineName.toUpperCase()}
                        <span className="offer-card__sep" aria-hidden="true">
                          {' '}
                          •{' '}
                        </span>
                        <span className="offer-card__flight">{offer.flightNumber}</span>
                      </span>
                      <span className="offer-card__meta">
                        <span>{stopLabel(offer)}</span>
                        <span className="meta-dot" aria-hidden="true" />
                        <span>{formatMinutes(offer.durationMin)}</span>
                        {offer.tag && (
                          <span className={`tag ${offer.tag === 'CHEAPEST' ? 'tag--solid' : 'tag--outline'}`}>
                            {offer.tag}
                          </span>
                        )}
                      </span>
                    </div>
                    <AirlineLogo logo={offer.logo} code={offer.airlineCode} size="md" />
                  </div>

                  <div className="offer-card__times">
                    <div className="offer-time">
                      <span className="offer-time__clock">{offer.departTime}</span>
                      <span className="offer-time__code">{offer.origin}</span>
                    </div>

                    <div className="offer-track" aria-hidden="true">
                      <span className="offer-track__line" />
                      <span className="offer-track__plane">
                        <Icon name="plane" size={11} />
                      </span>
                      <span className="offer-track__line" />
                    </div>

                    <div className="offer-time offer-time--right">
                      <span className="offer-time__clock">
                        {offer.arriveTime}
                        {offer.arriveDayOffset > 0 && <sup className="offer-time__plus">+{offer.arriveDayOffset}</sup>}
                      </span>
                      <span className="offer-time__code">{offer.destination}</span>
                    </div>
                  </div>
                </button>

                <footer className="offer-card__foot">
                  <div className="offer-price">
                    <span className="offer-price__value">{formatINR(offer.price)}</span>
                    <span className="offer-price__per">Per Adult</span>
                  </div>
                  <div className="offer-card__actions">
                    <span className="offer-card__fact">
                      {offer.aircraft} · {offer.onTimePct}% on time
                    </span>
                    <button
                      type="button"
                      className="offer-card__details"
                      onClick={() => setDetailOfferId(offer.id)}
                      aria-label={`View details for ${offer.flightNumber}`}
                    >
                      DETAILS
                      <Icon name="arrow-up-right" size={13} strokeWidth={2.1} />
                    </button>
                  </div>
                </footer>
              </article>
            ))}
          </div>
        </section>

        <p className="data-note">
          <Icon name="info" size={12} />
          {fare.meta.source === 'live'
            ? `Live fares via ${fare.meta.provider} · updated ${relativeTimeFromNow(fare.meta.updatedAt)}`
            : fare.meta.source === 'mock-fallback'
              ? (fare.meta.notice ?? 'Live provider unavailable — showing demo fares.')
              : 'Demo dataset · illustrative fares and forecasts, not bookable.'}
        </p>
      </div>

      <FareDetailSheet
        open={detailOffer !== null}
        offer={detailOffer}
        onClose={() => setDetailOfferId(null)}
      />
    </div>
  );
}

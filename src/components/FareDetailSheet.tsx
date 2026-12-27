import { useApp } from '../state/AppContext';
import { getAirport } from '../data/airports';
import { formatINR, formatUSD } from '../utils/format';
import { formatDayMonth, formatMinutes, formatWeekdayDayMonth } from '../utils/dates';
import type { AirlineOffer } from '../services/fares/types';
import { Sheet } from './Sheet';
import { AirlineLogo } from './AirlineLogo';
import { Icon } from './Icon';

interface FareDetailSheetProps {
  open: boolean;
  onClose: () => void;
  offer: AirlineOffer | null;
}

function stopLabel(offer: AirlineOffer): string {
  if (offer.stops === 0) return 'Direct';
  if (offer.stops === 1) return offer.via ? `1 Stop · ${offer.via}` : '1 Stop';
  return `${offer.stops} Stops${offer.via ? ` · ${offer.via}` : ''}`;
}

export function FareDetailSheet({ open, onClose, offer }: FareDetailSheetProps) {
  const { state, fare, flights, addWatchedRoute, openFlightOnMap, setTab, showToast } = useApp();

  if (!offer || !fare) {
    return <Sheet open={open} onClose={onClose} ariaLabel="Fare details">{null}</Sheet>;
  }

  const origin = getAirport(offer.origin);
  const destination = getAirport(offer.destination);
  const passengers = Math.max(1, fare.passengers);
  const total = offer.price * passengers;
  const existingWatch = state.watched.find(
    (item) => item.origin === offer.origin && item.destination === offer.destination,
  );
  const liveFlight = flights.find(
    (flight) =>
      flight.flightNumber.replace(/\s+/g, '').toUpperCase() === offer.flightNumber.replace(/\s+/g, '').toUpperCase() &&
      flight.origin === offer.origin &&
      flight.destination === offer.destination,
  );

  const handleWatch = () => {
    addWatchedRoute(offer.origin, offer.destination, offer.price, 'watching');
    showToast(`Watching ${offer.origin} → ${offer.destination} · we’ll flag price drops`);
    onClose();
  };

  const handleViewWatchlist = () => {
    onClose();
    setTab('alerts');
  };

  const handleTrack = () => {
    if (!liveFlight) return;
    onClose();
    openFlightOnMap(liveFlight.id);
  };

  const isLive = fare.meta.source === 'live';
  const facts: { label: string; value: string }[] = [
    { label: 'AIRCRAFT', value: offer.aircraft },
    { label: 'ON-TIME', value: offer.onTimePct > 0 ? `${offer.onTimePct}%` : 'Not provided' },
    { label: 'BAGGAGE', value: offer.baggage },
    { label: 'CO₂ / ADULT', value: offer.co2Kg > 0 ? `${offer.co2Kg} kg` : 'Estimated at checkout' },
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      ariaLabel={`${offer.airlineName} ${offer.flightNumber} fare details`}
      className="fare-sheet"
      footer={
        <div className="fare-sheet__footer">
          {existingWatch ? (
            <button type="button" className="button-primary button-primary--full" onClick={handleViewWatchlist}>
              <Icon name="check" size={16} strokeWidth={2.4} />
              VIEW IN WATCHED FLIGHTS
            </button>
          ) : (
            <button type="button" className="button-primary button-primary--full" onClick={handleWatch}>
              <Icon name="bell" size={16} strokeWidth={2} />
              WATCH THIS FARE
            </button>
          )}
          <span className="fare-sheet__fineprint">
            {isLive
              ? `Live verified fare via ${fare.meta.provider} · confirm before booking`
              : 'Estimated fare · no payment is taken'}
            {existingWatch ? ` · currently ${existingWatch.status === 'watching' ? 'watching' : 'alert set'}` : ''}
          </span>
        </div>
      }
    >
      <header className="fare-hero">
        <AirlineLogo logo={offer.logo} code={offer.airlineCode} size="lg" />
        <div className="fare-hero__copy">
          <span className="fare-hero__airline">{offer.airlineName}</span>
          <span className="fare-hero__number">{offer.flightNumber}</span>
        </div>
        <div className="fare-hero__tags">
          {offer.tag && <span className={`tag ${offer.tag === 'CHEAPEST' ? 'tag--solid' : 'tag--outline'}`}>{offer.tag}</span>}
          <span className="tag tag--outline">{fare.cabin}</span>
        </div>
      </header>

      <div className="fare-timeline" aria-label={`${offer.departTime} departure, ${offer.arriveTime} arrival`}>
        <div className="fare-stop">
          <span className="fare-stop__time">{offer.departTime}</span>
          <span className="fare-stop__code">{offer.origin}</span>
          <span className="fare-stop__city">{origin?.city ?? ''}</span>
          <span className="fare-stop__date">{formatDayMonth(fare.departDate)}</span>
        </div>

        <div className="fare-timeline__mid" aria-hidden="true">
          <span className="fare-timeline__duration">{formatMinutes(offer.durationMin)}</span>
          <span className="fare-timeline__track">
            <i />
            <span className="fare-timeline__plane">
              <Icon name="plane" size={13} />
            </span>
            <i />
          </span>
          <span className="fare-timeline__stops">{stopLabel(offer)}</span>
        </div>

        <div className="fare-stop fare-stop--right">
          <span className="fare-stop__time">
            {offer.arriveTime}
            {offer.arriveDayOffset > 0 && <sup className="fare-stop__plus">+{offer.arriveDayOffset}</sup>}
          </span>
          <span className="fare-stop__code">{offer.destination}</span>
          <span className="fare-stop__city">{destination?.city ?? ''}</span>
          <span className="fare-stop__date">
            {offer.arriveDayOffset > 0 ? formatDayMonth(fare.departDate) : 'Same day'}
          </span>
        </div>
      </div>

      <div className="fare-meta-row">
        <Icon name="calendar" size={14} />
        <span>
          {formatWeekdayDayMonth(fare.departDate)}
          {fare.tripType === 'round' && fare.returnDate ? ` → ${formatWeekdayDayMonth(fare.returnDate)}` : ' · One way'}
          {' · '}
          {fare.cabin} · {passengers} {passengers === 1 ? 'adult' : 'adults'}
        </span>
      </div>

      <div className="fare-facts">
        {facts.map((fact) => (
          <div key={fact.label} className="fare-fact">
            <span className="fare-fact__label">{fact.label}</span>
            <span className="fare-fact__value">{fact.value}</span>
          </div>
        ))}
      </div>

      <div className="fare-breakdown">
        <div className="fare-breakdown__row">
          <span>
            Fare per adult <em>× {passengers}</em>
          </span>
          <span>{formatINR(total)}</span>
        </div>
        <div className="fare-breakdown__row fare-breakdown__row--muted">
          <span>Taxes & carrier surcharges</span>
          <span>Included</span>
        </div>
        <div className="fare-breakdown__row fare-breakdown__row--muted">
          <span>Forecast cheapest day</span>
          <span>
            {formatDayMonth(fare.cheapestDay.date)} · {formatINR(fare.cheapestDay.price)}
          </span>
        </div>
        <div className="fare-breakdown__total">
          <div>
            <span className="fare-breakdown__total-label">TOTAL</span>
            <span className="fare-breakdown__total-sub">
              {passengers === 1 ? '1 adult' : `${passengers} adults`} · {fare.tripType === 'round' ? 'round trip' : 'one way'}
            </span>
          </div>
          <div className="fare-breakdown__total-price">
            <span>{formatINR(total)}</span>
            <em>{formatUSD(total / fare.usdRate)}</em>
          </div>
        </div>
      </div>

      {offer.bookingUrl && (
        <button
          type="button"
          className="button-primary button-primary--full"
          onClick={() => window.open(offer.bookingUrl, '_blank', 'noopener,noreferrer')}
        >
          <Icon name="arrow-up-right" size={16} strokeWidth={2.2} />
          CHECK LIVE FARE
        </button>
      )}

      {liveFlight && (
        <button type="button" className="button-secondary button-secondary--full" onClick={handleTrack}>
          <Icon name="radar" size={16} strokeWidth={1.9} />
          TRACK {liveFlight.flightNumber} ON LIVE MAP
          <Icon name="arrow-right" size={15} strokeWidth={2} className="button-secondary__arrow" />
        </button>
      )}
    </Sheet>
  );
}

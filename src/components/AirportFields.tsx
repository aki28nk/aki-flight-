import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../state/AppContext';
import { getAirport } from '../data/airports';
import {
  resolutionForIata,
  resolveAirports,
  type AirportResolution,
} from '../services/airports/airportResolver';
import { resolveAirportQueryAsync } from '../services/geocoding/geocodingService';
import { Icon } from './Icon';

type Side = 'from' | 'to';

interface FieldState {
  suggestions: AirportResolution[];
  searching: boolean;
  touched: boolean;
}

const EMPTY_FIELD: FieldState = { suggestions: [], searching: false, touched: false };

export function AirportFields() {
  const { state, updateSearch, swapAirports } = useApp();
  const { search } = state;

  const [focused, setFocused] = useState<Side | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [fields, setFields] = useState<Record<Side, FieldState>>({ from: EMPTY_FIELD, to: EMPTY_FIELD });
  const [swapTurns, setSwapTurns] = useState(0);

  const fromInputRef = useRef<HTMLInputElement>(null);
  const toInputRef = useRef<HTMLInputElement>(null);
  const blurTimer = useRef<number | null>(null);

  const queries: Record<Side, string> = { from: search.fromQuery, to: search.toQuery };
  const airports: Record<Side, string | null> = { from: search.fromAirport, to: search.toAirport };

  useEffect(() => {
    return () => {
      if (blurTimer.current) window.clearTimeout(blurTimer.current);
    };
  }, []);

  // Auto-resolve while typing (locally first, then optional remote geocoder in live mode).
  useEffect(() => {
    const side = focused;
    if (!side) return;
    const raw = side === 'from' ? search.fromQuery : search.toQuery;
    const query = raw.trim();

    if (query.length === 0) {
      setFields((prev) => ({ ...prev, [side]: EMPTY_FIELD }));
      return;
    }

    // Instant local preview so the UI never waits on a debounce for known cities.
    const quickLocal = resolveAirports(query, 4);
    if (quickLocal.length > 0) {
      setFields((prev) => ({ ...prev, [side]: { suggestions: quickLocal, searching: true, touched: true } }));
    } else {
      setFields((prev) => ({ ...prev, [side]: { ...prev[side], searching: true } }));
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const result = await resolveAirportQueryAsync(query);
      if (cancelled) return;
      setFields((prev) => ({
        ...prev,
        [side]: { suggestions: result.results, searching: false, touched: true },
      }));
      setActiveIndex(0);

      const top = result.results[0];
      if (top && top.confidence >= 0.7) {
        if (side === 'from') updateSearch({ fromAirport: top.airport.iata });
        else updateSearch({ toAirport: top.airport.iata });
      }
    }, 130);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [focused, search.fromQuery, search.toQuery, updateSearch]);

  const handleFocus = useCallback((side: Side) => {
    if (blurTimer.current) window.clearTimeout(blurTimer.current);
    setFocused(side);
    setActiveIndex(0);
    // keep the focused field visible above the mobile keyboard
    requestAnimationFrame(() => {
      const el = side === 'from' ? fromInputRef.current : toInputRef.current;
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }, []);

  const handleChange = useCallback(
    (side: Side, value: string) => {
      if (blurTimer.current) window.clearTimeout(blurTimer.current);
      setFocused(side);
      setActiveIndex(0);
      if (side === 'from') updateSearch({ fromQuery: value, fromAirport: null });
      else updateSearch({ toQuery: value, toAirport: null });
    },
    [updateSearch],
  );

  const selectResolution = useCallback(
    (side: Side, resolution: AirportResolution) => {
      if (blurTimer.current) window.clearTimeout(blurTimer.current);
      if (side === 'from') {
        updateSearch({
          fromQuery: resolution.placeLabel,
          fromAirport: resolution.airport.iata,
        });
      } else {
        updateSearch({
          toQuery: resolution.placeLabel,
          toAirport: resolution.airport.iata,
        });
      }
      setFields((prev) => ({ ...prev, [side]: { ...prev[side], searching: false } }));
      setFocused(null);
      setActiveIndex(0);
      const input = side === 'from' ? fromInputRef.current : toInputRef.current;
      if (input && document.activeElement === input) input.blur();
    },
    [updateSearch],
  );

  const handleBlur = useCallback(
    (side: Side) => {
      if (blurTimer.current) window.clearTimeout(blurTimer.current);
      // Delay lets a suggestion tap land before the list closes.
      blurTimer.current = window.setTimeout(() => {
        setFocused((current) => (current === side ? null : current));
        const raw = side === 'from' ? search.fromQuery : search.toQuery;
        const code = side === 'from' ? search.fromAirport : search.toAirport;
        if (code && raw.trim().length > 0) {
          const canonical = resolutionForIata(code)?.placeLabel;
          if (canonical && canonical !== raw) {
            if (side === 'from') updateSearch({ fromQuery: canonical });
            else updateSearch({ toQuery: canonical });
          }
        }
      }, 140);
    },
    [search.fromAirport, search.fromQuery, search.toAirport, search.toQuery, updateSearch],
  );

  const handleKeyDown = useCallback(
    (side: Side, event: React.KeyboardEvent<HTMLInputElement>) => {
      const field = fields[side];
      const count = field.suggestions.length;
      if (event.key === 'ArrowDown' && count > 0) {
        event.preventDefault();
        setActiveIndex((index) => (index + 1) % count);
      } else if (event.key === 'ArrowUp' && count > 0) {
        event.preventDefault();
        setActiveIndex((index) => (index - 1 + count) % count);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const pick = field.suggestions[activeIndex] ?? field.suggestions[0];
        if (pick) {
          selectResolution(side, pick);
        } else {
          const code = side === 'from' ? search.fromAirport : search.toAirport;
          if (code) {
            const label = resolutionForIata(code)?.placeLabel;
            if (label) {
              if (side === 'from') updateSearch({ fromQuery: label });
              else updateSearch({ toQuery: label });
            }
          }
          setFocused(null);
          (side === 'from' ? fromInputRef.current : toInputRef.current)?.blur();
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        setFocused(null);
        (side === 'from' ? fromInputRef.current : toInputRef.current)?.blur();
      }
    },
    [activeIndex, fields, search.fromAirport, search.toAirport, selectResolution, updateSearch],
  );

  const handleSwap = useCallback(() => {
    if (blurTimer.current) window.clearTimeout(blurTimer.current);
    setFocused(null);
    setFields({ from: EMPTY_FIELD, to: EMPTY_FIELD });
    setSwapTurns((turns) => turns + 1);
    swapAirports();
    const active = document.activeElement as HTMLElement | null;
    active?.blur?.();
  }, [swapAirports]);

  return (
    <div className="airport-fields">
      {(['from', 'to'] as Side[]).map((side, index) => {
        const query = queries[side];
        const code = airports[side];
        const airport = code ? getAirport(code) : undefined;
        const field = fields[side];
        const isFocused = focused === side;
        const showDropdown = isFocused && query.trim().length > 0 && (field.suggestions.length > 0 || (!field.searching && field.touched));
        const listId = `airport-list-${side}`;

        return (
          <div key={side} className={`airport-field-wrap ${isFocused ? 'is-focused' : ''} ${index === 0 ? 'airport-field-wrap--from' : ''}`}>
            <div className={`airport-field ${isFocused ? 'is-focused' : ''} ${airport ? 'has-resolution' : ''}`}>
              <div className="airport-field__top">
                <span className="airport-field__eyebrow">
                  <span className={`airport-field__marker ${side === 'to' ? 'is-solid' : ''}`} aria-hidden="true" />
                  {side === 'from' ? 'FROM' : 'TO'}
                </span>
                <input
                  ref={side === 'from' ? fromInputRef : toInputRef}
                  className="airport-field__input"
                  type="text"
                  inputMode="text"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="words"
                  spellCheck={false}
                  value={query}
                  placeholder={side === 'from' ? 'City, airport or country' : 'Where to?'}
                  aria-label={side === 'from' ? 'From airport' : 'To airport'}
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={showDropdown}
                  aria-controls={listId}
                  aria-activedescendant={
                    showDropdown && field.suggestions[activeIndex]
                      ? `airport-option-${side}-${field.suggestions[activeIndex].airport.iata}`
                      : undefined
                  }
                  onChange={(event) => handleChange(side, event.target.value)}
                  onFocus={() => handleFocus(side)}
                  onBlur={() => handleBlur(side)}
                  onKeyDown={(event) => handleKeyDown(side, event)}
                />
              </div>

              <div className="airport-field__resolution" aria-live="polite">
                {airport ? (
                  <>
                    <div className="airport-field__resolved-row">
                      <span className="airport-field__airport-name" title={airport.name}>
                        {airport.name}
                      </span>
                      <span className="iata-chip">[{airport.iata}]</span>
                    </div>
                    <span className="auto-resolved">
                      <Icon name="check" size={11} strokeWidth={2.2} />
                      Auto-resolved
                      {field.searching ? ' · updating…' : ''}
                    </span>
                  </>
                ) : field.searching ? (
                  <span className="airport-field__hint">Resolving nearest airport…</span>
                ) : field.touched && query.trim().length > 0 ? (
                  <span className="airport-field__hint airport-field__hint--empty">
                    No airport found — try a city or IATA code
                  </span>
                ) : (
                  <span className="airport-field__hint">Type a city or place — we’ll find the nearest airport</span>
                )}
              </div>
            </div>

            {showDropdown && (
              <div className="airport-suggest" id={listId} role="listbox" aria-label={side === 'from' ? 'Suggested departure airports' : 'Suggested arrival airports'}>
                {field.suggestions.length > 0 ? (
                  field.suggestions.map((resolution, optionIndex) => {
                    const active = optionIndex === activeIndex;
                    return (
                      <button
                        key={resolution.airport.iata}
                        id={`airport-option-${side}-${resolution.airport.iata}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={`airport-suggest__row ${active ? 'is-active' : ''}`}
                        onPointerDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveIndex(optionIndex)}
                        onClick={() => selectResolution(side, resolution)}
                      >
                        <span className="airport-suggest__code">{resolution.airport.iata}</span>
                        <span className="airport-suggest__text">
                          <span className="airport-suggest__name">{resolution.airport.name}</span>
                          <span className="airport-suggest__city">
                            {resolution.placeLabel}
                            {resolution.matchedBy === 'nearby' && resolution.distanceKm > 0
                              ? ` · ${Math.round(resolution.distanceKm)} km away`
                              : ''}
                          </span>
                        </span>
                        {optionIndex === 0 && (
                          <span className="airport-suggest__tag">
                            {field.searching ? '…' : 'AUTO'}
                          </span>
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="airport-suggest__empty">
                    <Icon name="search" size={15} />
                    <span>No matching airport. Try “Chennai”, “London, UK” or a code like “MAA”.</span>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      <motion.button
        type="button"
        className="swap-button"
        aria-label="Swap origin and destination"
        onClick={handleSwap}
        whileTap={{ scale: 0.9 }}
        animate={{ rotate: swapTurns * 180 }}
        transition={{ type: 'spring', stiffness: 360, damping: 22 }}
      >
        <Icon name="swap" size={19} strokeWidth={1.9} />
      </motion.button>
    </div>
  );
}

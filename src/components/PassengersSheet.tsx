import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import { Sheet } from './Sheet';
import { Icon } from './Icon';

interface PassengersSheetProps {
  open: boolean;
  onClose: () => void;
}

const MIN_PASSENGERS = 1;
const MAX_PASSENGERS = 9;

export function PassengersSheet({ open, onClose }: PassengersSheetProps) {
  const { state, updateSearch, showToast } = useApp();
  const [count, setCount] = useState(state.search.passengers);

  useEffect(() => {
    if (open) setCount(state.search.passengers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const step = (delta: number) => {
    setCount((current) => Math.min(MAX_PASSENGERS, Math.max(MIN_PASSENGERS, current + delta)));
  };

  const apply = () => {
    updateSearch({ passengers: count });
    onClose();
    if (count !== state.search.passengers) {
      showToast(count === 1 ? '1 adult selected' : `${count} adults selected`);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="Travelers"
      title="Who is flying?"
      footer={
        <button type="button" className="button-primary button-primary--full" onClick={apply}>
          APPLY · {count} {count === 1 ? 'ADULT' : 'ADULTS'}
        </button>
      }
    >
      <div className="stepper-card">
        <div className="stepper-card__copy">
          <span className="stepper-card__title">Adults</span>
          <span className="stepper-card__sub">Aged 12+ · up to {MAX_PASSENGERS} per booking</span>
        </div>
        <div className="stepper" role="group" aria-label="Number of adults">
          <button
            type="button"
            className="stepper__btn"
            aria-label="Remove one adult"
            disabled={count <= MIN_PASSENGERS}
            onClick={() => step(-1)}
          >
            <Icon name="minus" size={17} strokeWidth={2} />
          </button>
          <span className="stepper__value" aria-live="polite">
            {count}
          </span>
          <button
            type="button"
            className="stepper__btn"
            aria-label="Add one adult"
            disabled={count >= MAX_PASSENGERS}
            onClick={() => step(1)}
          >
            <Icon name="plus" size={17} strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="quick-counts" role="group" aria-label="Quick select">
        {[1, 2, 3, 4].map((value) => (
          <button
            key={value}
            type="button"
            className={`quick-count ${count === value ? 'is-active' : ''}`}
            aria-pressed={count === value}
            onClick={() => setCount(value)}
          >
            {value}
          </button>
        ))}
      </div>

      <p className="sheet-note">
        <Icon name="info" size={14} />
        Fares are shown per adult. Your total updates automatically on the prices screen.
      </p>
    </Sheet>
  );
}

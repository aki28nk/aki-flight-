import { useApp } from '../state/AppContext';
import { CABIN_MULTIPLIERS } from '../data/airlines';
import type { CabinClass } from '../services/fares/types';
import { Sheet } from './Sheet';
import { Icon, type IconName } from './Icon';

interface ClassSheetProps {
  open: boolean;
  onClose: () => void;
}

const OPTIONS: { cabin: CabinClass; description: string; meta: string; icon: IconName }[] = [
  { cabin: 'Economy', description: 'Standard seat · 1 checked bag', meta: 'Included', icon: 'seat' },
  { cabin: 'Business', description: 'Lie-flat seat · lounge access', meta: `×${CABIN_MULTIPLIERS.Business}`, icon: 'seat' },
  { cabin: 'First', description: 'Private suite · priority everything', meta: `×${CABIN_MULTIPLIERS.First}`, icon: 'sparkle' },
];

export function ClassSheet({ open, onClose }: ClassSheetProps) {
  const { state, updateSearch, showToast } = useApp();

  const select = (cabin: CabinClass) => {
    if (cabin !== state.search.cabin) {
      updateSearch({ cabin });
      showToast(`Cabin set to ${cabin} · fares refreshed`);
    }
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} eyebrow="Cabin" title="How do you want to fly?">
      <div className="class-list" role="radiogroup" aria-label="Cabin class">
        {OPTIONS.map((option) => {
          const active = state.search.cabin === option.cabin;
          return (
            <button
              key={option.cabin}
              type="button"
              role="radio"
              aria-checked={active}
              className={`class-option ${active ? 'is-active' : ''}`}
              onClick={() => select(option.cabin)}
            >
              <span className="class-option__icon">
                <Icon name={option.icon} size={19} strokeWidth={1.7} />
              </span>
              <span className="class-option__copy">
                <span className="class-option__title">
                  {option.cabin}
                  <span className="class-option__meta">{option.meta}</span>
                </span>
                <span className="class-option__desc">{option.description}</span>
              </span>
              <span className={`radio ${active ? 'is-checked' : ''}`} aria-hidden="true">
                {active && <Icon name="check" size={13} strokeWidth={2.6} />}
              </span>
            </button>
          );
        })}
      </div>
      <p className="sheet-note">
        <Icon name="info" size={14} />
        Business and First fares are estimated from the Economy fare for this route.
      </p>
    </Sheet>
  );
}

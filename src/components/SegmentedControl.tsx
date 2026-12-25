import { motion } from 'framer-motion';
import { Icon, type IconName } from './Icon';

interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  ariaLabel: string;
  className?: string;
  size?: 'md' | 'sm';
}

export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 520, damping: 36, mass: 0.7 };

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  className,
  size = 'md',
}: SegmentedControlProps<T>) {
  return (
    <div className={`segmented segmented--${size} ${className ?? ''}`} role="tablist" aria-label={ariaLabel}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={`segmented__item ${active ? 'is-active' : ''}`}
            onClick={() => {
              if (!active) onChange(option.value);
            }}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="segmented__thumb"
                transition={SPRING_SNAPPY}
              />
            )}
            <span className="segmented__content">
              {option.icon && <Icon name={option.icon} size={size === 'sm' ? 13 : 15} strokeWidth={1.9} />}
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

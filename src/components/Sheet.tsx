import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Icon } from './Icon';

const SHEET_SPRING = { type: 'spring' as const, stiffness: 430, damping: 40, mass: 0.9 };
const OVERLAY_TWEEN = { duration: 0.22, ease: [0.32, 0.72, 0, 1] as const };

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  ariaLabel?: string;
  className?: string;
}

/**
 * Tactile matte bottom sheet. Rendered into #sheet-root so it stays inside the
 * phone-width app shell on desktop previews and covers the full screen on phones.
 */
export function Sheet({ open, onClose, title, eyebrow, children, footer, ariaLabel, className }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;
  const root = document.getElementById('sheet-root');

  // Backdrop and sheet are sibling AnimatePresence children so each exit
  // animation runs independently (a nested parent exit could stall unmount).
  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet-backdrop"
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={OVERLAY_TWEEN}
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      {open && (
        <motion.section
          key="sheet-panel"
          className={`sheet ${className ?? ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel ?? title ?? 'Sheet'}
          initial={{ y: '104%' }}
          animate={{ y: 0 }}
          exit={{ y: '104%' }}
          transition={SHEET_SPRING}
          drag="y"
          dragDirectionLock
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.015, bottom: 0.55 }}
          dragMomentum={false}
          onDragEnd={(_, info) => {
            if (info.offset.y > 96 || info.velocity.y > 650) onClose();
          }}
        >
          <div className="sheet__grabber" aria-hidden="true" />
          <header className={`sheet__head ${title || eyebrow ? '' : 'sheet__head--compact'}`}>
            {title || eyebrow ? (
              <div className="sheet__titles">
                {eyebrow && <span className="eyebrow">{eyebrow}</span>}
                {title && <h2 className="sheet__title">{title}</h2>}
              </div>
            ) : (
              <span aria-hidden="true" />
            )}
            <button type="button" className="icon-button icon-button--sm" onClick={onClose} aria-label="Close">
              <Icon name="close" size={17} strokeWidth={1.9} />
            </button>
          </header>
          <div className="sheet__body">{children}</div>
          {footer && <footer className="sheet__footer">{footer}</footer>}
        </motion.section>
      )}
    </AnimatePresence>
  );

  return root ? createPortal(content, root) : content;
}

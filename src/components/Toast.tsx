import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../state/AppContext';
import { Icon } from './Icon';

const TOAST_SPRING = { type: 'spring' as const, stiffness: 480, damping: 34, mass: 0.7 };

export function Toast() {
  const { toast } = useApp();

  return (
    <div className="toast-layer" aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            className="toast"
            role="status"
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={TOAST_SPRING}
          >
            <span className="toast__icon">
              <Icon name="check" size={12} strokeWidth={2.6} />
            </span>
            <span className="toast__text">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

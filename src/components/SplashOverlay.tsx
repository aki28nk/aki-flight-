import { motion, AnimatePresence } from 'framer-motion';
import { Icon } from './Icon';

export function SplashOverlay({ show }: { show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="splash" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}>
          <motion.div className="splash__inner" initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5 }}>
            <div className="splash__mark"><Icon name="globe" size={28} /></div>
            <div className="splash__name">VAANAM</div>
            <div className="splash__sub">FLIGHT TRACKER</div>
            <div className="splash__plane-track" aria-hidden="true">
              <motion.div className="splash__plane" initial={{ x: -120, y: 0, rotate: 90 }} animate={{ x: 140, y: 0, rotate: 90 }} transition={{ duration: 1.4, ease: 'easeInOut' }}>
                <Icon name="plane" size={22} />
              </motion.div>
              <div className="splash__line" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { motion } from 'framer-motion';
import { Icon } from './Icon';

export function IntroScreen({ onDone }: { onDone: () => void }) {
  return (
    <div className="intro-screen">
      <div className="intro-glow" aria-hidden="true" />
      <motion.div className="intro-card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 28 }}>
        <div className="intro-badge">VAANAM</div>
        <div className="intro-plane-hero" aria-hidden="true">
          <motion.div className="intro-plane" initial={{ x: -140, y: 0, rotate: 90, opacity: 0 }} animate={{ x: 140, y: 0, rotate: 90, opacity: [0,1,1,0] }} transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 0.8, ease: 'easeInOut' }}>
            <Icon name="plane" size={34} />
          </motion.div>
          <div className="intro-route-line" />
        </div>
        <h1 className="intro-title">Track flights.<br /><span>Travel smarter.</span></h1>
        <p className="intro-sub">Real-time flight map, smart fare comparison, price alerts, and trip tools — in one clean app.</p>
        <div className="intro-features">
          {['Live flight map', 'Price comparison & alerts', 'Currency + expenses'].map((t) => (
            <div key={t} className="intro-feature"><span className="intro-feature__dot" />{t}</div>
          ))}
        </div>
        <motion.button type="button" className="button-primary button-primary--cta intro-cta" onClick={onDone} whileTap={{ scale: 0.98 }}>
          <span className="button-primary__label">GET STARTED</span>
          <span className="button-primary__icon" aria-hidden="true"><Icon name="arrow-right" size={18} strokeWidth={2.2} /></span>
        </motion.button>
        <p className="intro-note">No demo data. Live sources when available. You control your data.</p>
      </motion.div>
    </div>
  );
}

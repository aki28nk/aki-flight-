import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';
import { initFirebaseAnalytics } from './services/firebase/client';

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  // Never register a SW during local dev — it can cache the Vite dev shell and
  // make HMR / refreshes confusing.
  if (import.meta.env.DEV) return;

  // Service workers require a secure context (https / localhost) and, in
  // sandboxed previews, a same-origin top-level window.
  const isLocalhost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
  if (!window.isSecureContext && !isLocalhost) return;
  if (window.self !== window.top) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Non-fatal: the app works fine without offline caching.
    });
  });
}

registerServiceWorker();
void initFirebaseAnalytics();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

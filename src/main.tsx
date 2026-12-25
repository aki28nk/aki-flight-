import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';

const container = document.getElementById('root');
if (!container) throw new Error('Vaanam could not find the #root element');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Register the offline service worker in production over http(s) only, outside
// embedded previews. Dev mode is intentionally excluded so HMR stays fresh.
const canRegisterServiceWorker =
  import.meta.env.PROD &&
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' || window.location.protocol === 'http:') &&
  window.self === window.top && // not inside the chat preview iframe
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1';

if (canRegisterServiceWorker) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Offline caching is a progressive enhancement; the app works without it.
    });
  });
}

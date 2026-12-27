import { appConfig } from './config';
import { fetchJson } from './http';

/**
 * Resolves the Vaanam live API proxy (see server/index.mjs).
 * - VITE_API_PROXY_URL wins (external deployment).
 * - Otherwise we probe same-origin `/api/health` once (works in dev via Vite
 *   proxy and when the PWA is hosted next to the server).
 * - Returns null when no proxy is available so callers can fall back to
 *   direct sources or clearly labeled estimates.
 */
const PROXY_STORAGE_KEY = 'vaanam.liveProxyUrl';

let probePromise: Promise<string | null> | null = null;

export function resetLiveApiProbe(): void {
  probePromise = null;
}

/** Runtime proxy URL saved in Settings (works in installed APK without rebuild). */
export function getSavedLiveProxyUrl(): string {
  try { return window.localStorage.getItem(PROXY_STORAGE_KEY) ?? ''; } catch { return ''; }
}

export function setSavedLiveProxyUrl(url: string): void {
  const clean = url.trim().replace(/\/+$/, '');
  try {
    if (clean) window.localStorage.setItem(PROXY_STORAGE_KEY, clean);
    else window.localStorage.removeItem(PROXY_STORAGE_KEY);
  } catch { /* ignore */ }
  resetLiveApiProbe();
}

export function getLiveApiBase(): Promise<string | null> {
  const saved = getSavedLiveProxyUrl();
  if (saved) return Promise.resolve(saved);
  if (appConfig.apiProxyUrl) return Promise.resolve(appConfig.apiProxyUrl);
  if (probePromise) return probePromise;
  probePromise = (async () => {
    try {
      const health = new URL('/api/health', window.location.origin || 'http://localhost');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 800);
      try {
        const res = await fetch(health, { signal: controller.signal, headers: { Accept: 'application/json' } });
        if (!res.ok) return null;
        const data = (await res.json()) as { ok?: boolean };
        return data.ok === true ? '' : null;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return null;
    }
  })();
  return probePromise;
}

/** Build a proxy URL for an allowlisted provider, or null when no proxy is running. */
export async function liveProxyUrl(provider: string, pathWithQuery: string): Promise<string | null> {
  const base = await getLiveApiBase();
  if (base === null) return null;
  const path = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
  return `${base}/api/proxy/${provider}${path}`;
}

/** Fetch JSON through the live proxy; returns null if no proxy is available. */
export async function fetchLiveProxyJson<T>(
  provider: string,
  pathWithQuery: string,
  options: RequestInit & { timeoutMs?: number } = {},
): Promise<T | null> {
  const url = await liveProxyUrl(provider, pathWithQuery);
  if (!url) return null;
  return fetchJson<T>(url, { timeoutMs: 10_000, ...options });
}

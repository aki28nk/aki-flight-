/**
 * Vaanam live API proxy (zero dependencies, Node 18+).
 *
 * Why: OpenSky only sends CORS for its own origin, adsb.lol sends no CORS
 * headers, and fare APIs must never expose private keys in the client bundle.
 * This server allowlists a small set of upstream hosts, injects server-side
 * credentials, adds CORS headers, and caches responses to respect free quotas.
 *
 * Run: `node server/index.mjs` (default port 8787), or deploy to any Node host
 * and set VITE_API_PROXY_URL to its origin.
 */
import http from 'node:http';

// Public affiliate token published by Fuji Daily / Travelpayouts for free
// keyless access to cached Aviasales Flight Data. Override with your own
// TRAVELPAYOUTS_TOKEN in production.
export const PUBLIC_TRAVELPAYOUTS_TOKEN = '8e12db1a1a189d528cdb52f4d26bf38e';

const MAX_BODY_BYTES = 512 * 1024;
const UPSTREAM_TIMEOUT_MS = 12_000;

const PROVIDERS = {
  opensky: {
    base: 'https://opensky-network.org',
    ttlMs: 180_000,
    allowPost: false,
  },
  adsb: {
    base: 'https://api.adsb.lol',
    ttlMs: 180_000,
    allowPost: false,
  },
  travelpayouts: {
    base: 'https://api.travelpayouts.com',
    ttlMs: 180_000,
    allowPost: false,
    injectToken: true,
  },
  flatflights: {
    base: 'https://flat.flights',
    ttlMs: 300_000,
    allowPost: false,
  },
  duffel: {
    base: 'https://api.duffel.com',
    ttlMs: 120_000,
    allowPost: true,
  },
  skyscanner: {
    base: (env) => `https://${env.SKYSCANNER_API_HOST || 'sky-scrapper.p.rapidapi.com'}`,
    ttlMs: 120_000,
    allowPost: false,
  },
  airlabs: {
    base: 'https://airlabs.co',
    ttlMs: 60_000,
    allowPost: false,
    injectQueryKey: { param: 'api_key', env: 'AIRLABS_API_KEY' },
  },
  aviationstack: {
    base: 'https://api.aviationstack.com',
    ttlMs: 60_000,
    allowPost: false,
    injectQueryKey: { param: 'access_key', env: 'AVIATIONSTACK_API_KEY' },
  },
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Duffel-Version, X-RapidAPI-Key, X-RapidAPI-Host',
  'Access-Control-Max-Age': '86400',
};

/** Build a validated upstream URL and headers for an allowlisted provider. */
export function buildUpstreamRequest(providerId, rawPath = '/', rawQuery = '', env = process.env) {
  const spec = PROVIDERS[providerId];
  if (!spec) return null;

  let path;
  try {
    path = decodeURIComponent(rawPath);
  } catch {
    return null;
  }
  if (!path.startsWith('/') || path.includes('..') || path.includes('//') || !/^[A-Za-z0-9._~/\-]*$/.test(path)) {
    return null;
  }

  const base = typeof spec.base === 'function' ? spec.base(env) : spec.base;
  let url;
  try {
    url = new URL(base + path);
  } catch {
    return null;
  }

  const query = new URLSearchParams(rawQuery);
  const headers = { Accept: 'application/json' };

  if (spec.injectToken) {
    const token = env.TRAVELPAYOUTS_TOKEN || PUBLIC_TRAVELPAYOUTS_TOKEN;
    if (!query.has('token')) query.set('token', token);
    headers['X-Access-Token'] = query.get('token') || token;
  }
  if (spec.injectQueryKey && env[spec.injectQueryKey.env]) {
    if (!query.has(spec.injectQueryKey.param)) {
      query.set(spec.injectQueryKey.param, env[spec.injectQueryKey.env]);
    }
  }
  if (providerId === 'duffel' && env.DUFFEL_ACCESS_TOKEN) {
    headers.Authorization = `Bearer ${env.DUFFEL_ACCESS_TOKEN}`;
    headers['Duffel-Version'] = 'v2';
  }
  if (providerId === 'skyscanner') {
    if (env.SKYSCANNER_API_KEY) headers['X-RapidAPI-Key'] = env.SKYSCANNER_API_KEY;
    headers['X-RapidAPI-Host'] = env.SKYSCANNER_API_HOST || 'sky-scrapper.p.rapidapi.com';
  }
  if (providerId === 'flatflights') {
    headers['User-Agent'] = 'Vaanam/1.1 (+https://github.com/aki28nk/Vaanam)';
  }

  url.search = query.toString();
  return { url, headers, ttlMs: spec.ttlMs, allowPost: spec.allowPost };
}

function json(res, status, body, extra = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    ...CORS_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extra,
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) { reject(new Error('Payload too large')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export function createProxyServer(env = process.env) {
  const cache = new Map();

  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS_HEADERS);
      res.end();
      return;
    }

    const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'GET' && parsed.pathname === '/api/health') {
      json(res, 200, { ok: true, service: 'vaanam-live-api', providers: Object.keys(PROVIDERS), cached: cache.size });
      return;
    }

    const match = parsed.pathname.match(/^\/api\/proxy\/([a-z0-9]+)(\/.*)?$/);
    if (!match) {
      json(res, 404, { error: 'not_found', message: 'Use /api/health or /api/proxy/{provider}/{path}' });
      return;
    }

    const [, providerId, rawPath = '/'] = match;
    const spec = PROVIDERS[providerId];
    if (!spec) {
      json(res, 403, { error: 'provider_not_allowed', provider: providerId });
      return;
    }
    const method = req.method || 'GET';
    if (method !== 'GET' && !(method === 'POST' && spec.allowPost)) {
      json(res, 405, { error: 'method_not_allowed' });
      return;
    }

    const request = buildUpstreamRequest(providerId, rawPath, parsed.search.slice(1), env);
    if (!request) {
      json(res, 400, { error: 'invalid_upstream_path' });
      return;
    }

    const cacheKey = `${method}|${request.url.toString()}`;
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.writeHead(cached.status, {
        ...CORS_HEADERS,
        'Content-Type': cached.contentType,
        'Cache-Control': `public, max-age=${Math.floor(Math.max(1, cached.expiresAt - Date.now()) / 1000)}`,
        'X-Vaanam-Cache': 'HIT',
      });
      res.end(cached.body);
      return;
    }

    try {
      let body;
      if (method === 'POST') body = await readBody(req);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
      let upstream;
      try {
        upstream = await fetch(request.url, {
          method,
          headers: request.headers,
          ...(body ? { body } : {}),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      const text = await upstream.text();
      const contentType = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
      if (upstream.ok) {
        cache.set(cacheKey, { status: upstream.status, body: text, contentType, expiresAt: Date.now() + request.ttlMs });
      }
      res.writeHead(upstream.ok ? upstream.status : upstream.status, {
        ...CORS_HEADERS,
        'Content-Type': contentType,
        'Cache-Control': `public, max-age=${Math.floor(request.ttlMs / 1000)}`,
        'X-Vaanam-Cache': 'MISS',
      });
      res.end(text);
    } catch (error) {
      if (cached) {
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': cached.contentType,
          'Cache-Control': 'public, max-age=30',
          'X-Vaanam-Cache': 'STALE',
        });
        res.end(cached.body);
        return;
      }
      json(res, 502, { error: 'upstream_unavailable', message: error instanceof Error ? error.message : 'Network error' });
    }
  });
}

// Start only when executed directly, so tests can import createProxyServer.
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const port = Number(process.env.PORT || 8787);
  createProxyServer().listen(port, '0.0.0.0', () => {
    console.log(`Vaanam live API proxy listening on http://0.0.0.0:${port}`);
  });
}

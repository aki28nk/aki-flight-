export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD';

export const CURRENCIES: { code: CurrencyCode; symbol: string; name: string }[] = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
];

const FALLBACK_RATES: Record<CurrencyCode, number> = {
  INR: 1,
  USD: 0.012,
  EUR: 0.011,
  GBP: 0.0094,
  AED: 0.044,
  SGD: 0.016,
};

const CACHE_KEY = 'vaanam.fx.v1';
const TTL_MS = 6 * 60 * 60 * 1000;

type Rates = Record<CurrencyCode, number>;

export function getCurrencyMeta(code: CurrencyCode) {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function convertFromINR(amountINR: number, to: CurrencyCode, rates: Rates): number {
  return amountINR * (rates[to] ?? FALLBACK_RATES[to] ?? 1);
}

export function formatMoney(amountINR: number, to: CurrencyCode, rates: Rates): string {
  const value = convertFromINR(amountINR, to, rates);
  const meta = getCurrencyMeta(to);
  const digits = to === 'INR' ? 0 : value >= 1000 ? 0 : 2;
  const formatted = new Intl.NumberFormat(to === 'INR' ? 'en-IN' : 'en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
  return `${meta.symbol}${formatted}`;
}

export async function getRates(): Promise<Rates> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { at: number; rates: Rates };
      if (Date.now() - parsed.at < TTL_MS && parsed.rates?.USD) return { ...FALLBACK_RATES, ...parsed.rates };
    }
  } catch { /* ignore */ }

  try {
    const symbols = CURRENCIES.filter((c) => c.code !== 'INR').map((c) => c.code).join(',');
    const res = await fetch(`https://api.frankfurter.app/latest?from=INR&to=${encodeURIComponent(symbols)}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error('fx failed');
    const data = (await res.json()) as { rates?: Record<string, number> };
    const rates: Rates = { ...FALLBACK_RATES, INR: 1 };
    for (const [k, v] of Object.entries(data.rates ?? {})) {
      if (k in FALLBACK_RATES && typeof v === 'number') rates[k as CurrencyCode] = v;
    }
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), rates })); } catch { /* ignore */ }
    return rates;
  } catch {
    return FALLBACK_RATES;
  }
}

export function fallbackRates(): Rates {
  return { ...FALLBACK_RATES };
}

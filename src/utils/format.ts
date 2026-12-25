const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export function formatINR(value: number): string {
  return inrFormatter.format(Math.round(value));
}

export function formatUSD(value: number): string {
  return usdFormatter.format(Math.round(value));
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat('en-IN').format(Math.round(value));
}

export function roundTo100(value: number): number {
  return Math.round(value / 100) * 100;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Deterministic 32-bit hash used for repeatable mock flight numbers. */
export function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

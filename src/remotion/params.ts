/** Type-safe-ish readers for the loosely-typed scene params bag. */
export const pStr = (v: unknown, fb: string): string =>
  typeof v === 'string' && v.trim().length ? v.trim() : fb;

export const pNum = (v: unknown, fb: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fb;
};

export const pStrArr = (v: unknown, fb: string[]): string[] => {
  if (!Array.isArray(v)) return fb;
  const out = v.map((x) => String(x).trim()).filter(Boolean);
  return out.length ? out : fb;
};

export interface BarDatum {
  label: string;
  value: number;
}

export const pBars = (v: unknown, fb: BarDatum[]): BarDatum[] => {
  if (!Array.isArray(v)) return fb;
  const out = v
    .map((b) => {
      if (typeof b !== 'object' || b === null) return null;
      const rec = b as Record<string, unknown>;
      const value = Number(rec.value);
      return {
        label: String(rec.label ?? 'Item'),
        value: Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50,
      };
    })
    .filter((x): x is BarDatum => x !== null);
  return out.length ? out : fb;
};

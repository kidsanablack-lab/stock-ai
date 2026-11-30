/* eslint-disable @typescript-eslint/no-explicit-any */
// Small helpers shared by the page generator (lib/company-gen).

export const round1 = (v: number) => Math.round(v * 10) / 10;
export const round2 = (v: number) => Math.round(v * 100) / 100;
export const round3 = (v: number) => Math.round(v * 1000) / 1000;
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const lastOf = <T>(a: T[]): T => a[a.length - 1];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export const isIsoDate = (s: unknown): s is string => typeof s === "string" && ISO.test(s);

/** "2026-11-27" -> "Nov 27, 2026". Anything that is not a plain ISO date is an error, so a typo cannot reach a page. */
export function fmtDate(iso: string): string {
  const m = ISO.exec(iso);
  if (!m) throw new Error(`Date "${iso}" must look like 2026-11-27`);
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

/** Days from a to b (both ISO dates). */
export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);
}

const isPlain = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Objects are merged key by key, everything else (arrays, strings, numbers) in `over` replaces `base`. */
export function deepMerge(base: any, over: any): any {
  if (over === undefined) return base;
  if (isPlain(base) && isPlain(over)) {
    const out: Record<string, any> = { ...base };
    for (const k of Object.keys(over)) out[k] = deepMerge(base[k], over[k]);
    return out;
  }
  return over;
}

/**
 * Like toFixed, but a value that ends exactly in a half rounds UP (31.15 -> "31.2").
 * toFixed gives "31.1" because 31.15 is stored as 31.1499999..., and the same company page would then show two different roundings.
 */
export function fixed(v: number, d: number): string {
  const m = 10 ** d;
  const r = Math.round(Math.abs(v) * m + 1e-9) / m;
  return `${v < 0 && r !== 0 ? "-" : ""}${r.toFixed(d)}`;
}
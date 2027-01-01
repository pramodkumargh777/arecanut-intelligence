import { useSyncExternalStore } from "react";

/**
 * A grower's price watch: "tell me when Rashi crosses ₹45,000". It is kept only on this device (nothing is sent
 * anywhere, and there is no account), one watch per variety. The home page checks it against the latest cooperative
 * rates whenever it is opened. A browser that blocks storage keeps the watch until the page closes.
 */
export type PriceWatch = { price: number; setOn: string };
type Watches = Record<string, PriceWatch>;

const KEY = "ani-price-watch";
const EVENT = "ani-price-watch-change";
export const WATCH_MIN = 1_000;
export const WATCH_MAX = 200_000;
let memory: Watches = {};

function readRaw(): string {
  if (typeof window === "undefined") return JSON.stringify(memory);
  try { return localStorage.getItem(KEY) ?? JSON.stringify(memory); }
  catch { return JSON.stringify(memory); }
}

function parse(raw: string): Watches {
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: Watches = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      const watch = entry as Partial<PriceWatch> | null;
      if (watch && typeof watch.price === "number" && isValidWatchPrice(watch.price) && typeof watch.setOn === "string") out[key] = { price: watch.price, setOn: watch.setOn };
    }
    return out;
  } catch { return {}; }
}

export function isValidWatchPrice(price: number) {
  return Number.isInteger(price) && price >= WATCH_MIN && price <= WATCH_MAX;
}

/** Sets (or with null, clears) the watch for one variety. */
export function setPriceWatch(variety: string, price: number | null, today: string) {
  const next = parse(readRaw());
  if (price === null) delete next[variety];
  else if (isValidWatchPrice(price)) next[variety] = { price, setOn: today };
  else return;
  memory = next;
  if (typeof window !== "undefined") {
    try { localStorage.setItem(KEY, JSON.stringify(next)); }
    catch { /* kept in memory for this visit */ }
    window.dispatchEvent(new Event(EVENT));
  }
}

function subscribe(callback: () => void) {
  const storageChanged = (event: StorageEvent) => { if (event.key === KEY || event.key === null) callback(); };
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", storageChanged);
  return () => { window.removeEventListener(EVENT, callback); window.removeEventListener("storage", storageChanged); };
}

/** Every watch on this device, for offering them to an account after sign-in (services/deviceImport.ts). */
export const readPriceWatches = (): Watches => parse(readRaw());

/** The saved watch for one variety, or null. */
export function readPriceWatch(variety: string): PriceWatch | null {
  return parse(readRaw())[variety] ?? null;
}

export function usePriceWatch(variety: string): PriceWatch | null {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "{}");
  return parse(raw)[variety] ?? null;
}

/** A suggested watch price: the best rate today rounded up to the next ₹500 step above it. */
export function suggestWatchPrice(best: number | null) {
  if (!best || best <= 0) return null;
  const next = Math.ceil((best + 1) / 500) * 500;
  return Math.min(WATCH_MAX, Math.max(WATCH_MIN, next));
}

import { useMemo, useSyncExternalStore } from "react";
import { marketBySlug, type MarketPlace } from "./markets";

/**
 * The grower's own town, kept only on this device. The home page leads with its rates, the bottom bar's "My town" opens
 * its page, and the town page can set or clear it. A browser that blocks storage keeps the choice until the page closes.
 */
const KEY = "ani-my-town";
const RECENT_KEY = "ani-recent-towns";
export const MAX_RECENT_TOWNS = 3;
const EVENT = "ani-my-town-change";
let memory: string | null = null;
let recentMemory: string[] = [];

function read(): string | null {
  if (typeof window === "undefined") return memory;
  try { return localStorage.getItem(KEY) ?? memory; }
  catch { return memory; }
}

function readRecentRaw(): string[] {
  if (typeof window === "undefined") return recentMemory;
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === "string");
    }
  } catch { /* fall back to memory */ }
  return recentMemory;
}

/** Records a town slug at the front of the recent-towns list (max 3 valid towns), surviving "All towns" clears. */
export function recordRecentTown(slug: string) {
  const place = marketBySlug(slug);
  if (!place) return;
  const next = [place.slug, ...readRecentRaw().map((entry) => marketBySlug(entry)?.slug).filter((entry): entry is string => Boolean(entry) && entry !== place.slug)]
    .slice(0, MAX_RECENT_TOWNS);
  recentMemory = next;
  if (typeof window !== "undefined") {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); }
    catch { /* kept in memory for this visit */ }
  }
}

function readRecentSerialized(): string {
  const saved = marketBySlug(read() ?? undefined)?.slug;
  const recent = readRecentRaw().map((entry) => marketBySlug(entry)?.slug).filter((entry): entry is string => Boolean(entry));
  const merged = saved ? [saved, ...recent.filter((entry) => entry !== saved)] : recent;
  return merged.slice(0, MAX_RECENT_TOWNS).join(",");
}

export function setMyTown(slug: string | null) {
  memory = slug;
  if (slug) recordRecentTown(slug);
  if (typeof window !== "undefined") {
    try {
      if (slug) localStorage.setItem(KEY, slug);
      else localStorage.removeItem(KEY);
    } catch { /* kept in memory for this visit */ }
    window.dispatchEvent(new Event(EVENT));
  }
}

/** The saved town first, then the recent ones, for offering them to an account after sign-in (services/deviceImport.ts). */
export function readDeviceTowns(): { mine?: string; recent: string[] } {
  const mine = marketBySlug(read() ?? undefined)?.slug;
  return { mine, recent: readRecentSerialized().split(",").filter((slug) => slug && slug !== mine) };
}

/** Resets in-memory fallback state for isolated unit tests. */
export function resetMyTownMemory() {
  memory = null;
  recentMemory = [];
}

function subscribe(callback: () => void) {
  const storageChanged = (event: StorageEvent) => { if (event.key === KEY || event.key === RECENT_KEY || event.key === null) callback(); };
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", storageChanged);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", storageChanged);
  };
}

/** The saved town, or undefined when none is saved or the saved one is no longer listed. */
export function useMyTown(): MarketPlace | undefined {
  const slug = useSyncExternalStore(subscribe, read, () => null);
  return marketBySlug(slug ?? undefined);
}

/** Up to 3 recently selected towns (most recent first), seeded with the current saved town if present. */
export function useRecentTowns(): MarketPlace[] {
  const serialized = useSyncExternalStore(subscribe, readRecentSerialized, readRecentSerialized);
  return useMemo(
    () => (serialized ? serialized.split(",").map((slug) => marketBySlug(slug)).filter((place): place is MarketPlace => Boolean(place)) : []),
    [serialized],
  );
}

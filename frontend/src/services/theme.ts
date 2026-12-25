import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

export type Theme = "light" | "dark";
const KEY = "areca-pulse-theme";
const EVENT = "areca-pulse-theme-change";

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch (error) {
    console.warn("Theme preference could not be read.", error);
    return null;
  }
}

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(EVENT));
}

export function setTheme(theme: Theme, from?: HTMLElement | null) {
  try { localStorage.setItem(KEY, theme); }
  catch (error) { console.warn("Theme preference could not be saved.", error); }
  wipe(() => apply(theme), from);
}

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * The new theme spreads as a circle from the button that was pressed, instead of the whole screen flashing at once.
 * Where the browser has no View Transitions (or "reduce motion" is on, or nothing was pressed) the theme simply
 * switches. The page underneath is fully in the new theme the moment the update runs; only the reveal is animated.
 */
function wipe(update: () => void, from?: HTMLElement | null) {
  const doc = document as ViewTransitionDocument;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!from || reduce || typeof doc.startViewTransition !== "function") { update(); return; }
  const box = from.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const root = document.documentElement;
  root.style.setProperty("--wipe-x", `${x}px`);
  root.style.setProperty("--wipe-y", `${y}px`);
  root.style.setProperty("--wipe-r", `${Math.ceil(radius)}px`);
  root.classList.add("theme-wiping");
  try {
    const transition = doc.startViewTransition.call(doc, () => flushSync(update)) as { finished?: Promise<unknown> } | undefined;
    void Promise.resolve(transition?.finished).catch(() => undefined).finally(() => root.classList.remove("theme-wiping"));
  } catch {
    root.classList.remove("theme-wiping");
    update();
  }
}

function subscribe(callback: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const systemChanged = () => { if (!savedTheme()) apply(systemTheme()); };
  const storageChanged = (event: StorageEvent) => { if (event.key === KEY || event.key === null) apply(savedTheme() ?? systemTheme()); };
  media.addEventListener("change", systemChanged);
  window.addEventListener("storage", storageChanged);
  window.addEventListener(EVENT, callback);
  return () => {
    media.removeEventListener("change", systemChanged);
    window.removeEventListener("storage", storageChanged);
    window.removeEventListener(EVENT, callback);
  };
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === "dark" ? "dark" : "light", () => "light");
}

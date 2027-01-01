import { useEffect, type RefObject } from "react";

/** Near the top of the page the bar always shows. */
const TOP_ZONE = 72;
/** Smaller movements are a resting thumb, not a change of direction. */
const TURN = 6;

/**
 * Tucks the phone top bar away while the reader scrolls down and brings it back as soon as they scroll up, so the menu
 * is never more than a flick away and the prices keep the whole screen. It only sets `data-topbar` on <html>; the
 * movement itself is CSS, for phones only (responsive.css).
 */
export function useTuckAway(bar: RefObject<HTMLElement>) {
  useEffect(() => {
    const root = document.documentElement;
    let last = window.scrollY;
    function onScroll() {
      // iPhones report positions past either end while the page bounces; those are not scrolling.
      const y = Math.min(Math.max(0, window.scrollY), root.scrollHeight - window.innerHeight);
      if (y > TOP_ZONE && Math.abs(y - last) < TURN) return;
      const away = y > TOP_ZONE && y > last && !bar.current?.querySelector('[aria-expanded="true"]');
      last = y;
      if (away) root.dataset.topbar = "away";
      else delete root.dataset.topbar;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); delete root.dataset.topbar; };
  }, [bar]);
}

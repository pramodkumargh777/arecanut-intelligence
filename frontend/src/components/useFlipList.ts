import { useEffect, useLayoutEffect, useRef } from "react";

const FLIP_ID = "flip";
const FLIP_MS = 280;
const EASE = "cubic-bezier(.2, .8, .2, 1)";

type Spot = { x: number; y: number };

/** Each keyed child's top-left corner, measured from the list's own corner so scrolling or the list moving does not count. */
function measure(list: HTMLElement) {
  const base = list.getBoundingClientRect();
  const spots = new Map<string, Spot>();
  for (const child of Array.from(list.children)) {
    if (!(child instanceof HTMLElement) || !child.dataset.flipKey) continue;
    const box = child.getBoundingClientRect();
    spots.set(child.dataset.flipKey, { x: box.left - base.left, y: box.top - base.top });
  }
  return spots;
}

const keyedChildren = (list: HTMLElement) => Array.from(list.children).filter((child): child is HTMLElement => child instanceof HTMLElement && Boolean(child.dataset.flipKey));

/**
 * Rows that change place glide there instead of jumping: when a list's rows are re-ordered (a new variety ranks the
 * branches differently), each row that stays slides from where it was to where it now is. Give each row a stable
 * `data-flip-key`; rows that arrive or leave are left to their own enter and exit styles.
 *
 * Only a change in the rows or their order animates. A resize or a font load just re-measures, so nothing ever moves
 * by itself. Transform only, so it is composited and smooth on phones; skipped for "reduce motion" and where the
 * browser has no Web Animations. The rows' resting layout is never touched, so an interrupted slide leaves nothing out
 * of place.
 */
export function useFlipList<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const spots = useRef(new Map<string, Spot>());
  const order = useRef<string | null>(null);
  const watched = useRef<{ list: HTMLElement; stop: () => void } | null>(null);

  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) { spots.current = new Map(); order.current = null; return; }
    const rows = keyedChildren(list);
    const sequence = rows.map((row) => row.dataset.flipKey).join("\n");
    // Stop slides still running, so the reading below is the layout itself rather than a row caught mid-way.
    rows.forEach((row) => row.getAnimations?.().forEach((animation) => { if (animation.id === FLIP_ID) animation.cancel(); }));
    const before = spots.current;
    const changed = order.current !== null && sequence !== order.current;
    // Measuring forces a layout, so it is done only when the rows changed or have not been measured yet.
    if (!changed && order.current !== null) return;
    const after = measure(list);
    spots.current = after;
    order.current = sequence;
    if (!changed || typeof list.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    for (const row of rows) {
      const from = before.get(row.dataset.flipKey!);
      const to = after.get(row.dataset.flipKey!);
      if (!from || !to) continue;
      const dx = from.x - to.x;
      const dy = from.y - to.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      row.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: FLIP_MS, easing: EASE, id: FLIP_ID });
    }
  });

  // Keep the resting positions current when the layout changes without the rows changing: a resize, a row's own
  // reveal animation finishing, fonts arriving. The next re-order then starts from where the rows really are.
  useLayoutEffect(() => {
    const list = ref.current;
    if (watched.current?.list === list) return;
    watched.current?.stop();
    watched.current = null;
    if (!list) return;
    const refresh = () => { if (ref.current === list) spots.current = measure(list); };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(refresh);
    observer?.observe(list);
    list.addEventListener("animationend", refresh);
    let live = true;
    void document.fonts?.ready.then(() => { if (live) refresh(); });
    watched.current = { list, stop: () => { live = false; observer?.disconnect(); list.removeEventListener("animationend", refresh); } };
  });
  useEffect(() => () => { watched.current?.stop(); watched.current = null; }, []);

  return ref;
}

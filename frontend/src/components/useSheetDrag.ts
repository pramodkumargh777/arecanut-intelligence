import { useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

/** Dragged this share of the sheet's height, it closes on release; less, and it settles back. */
const CLOSE_SHARE = 0.25;
/** A downward flick this fast (px per ms) closes the sheet however short the drag. */
const FLICK_SPEED = 0.5;
/** Below this many pixels a press is a tap, not a drag. */
const DEAD_ZONE = 4;
const SETTLE_MS = 200;
const EASE = "cubic-bezier(.2, .8, .2, 1)";

/**
 * Drag a phone bottom sheet down by its header to close it, as native sheets close. The header is the only handle, so
 * scrolling the list inside the sheet never fights the drag. The sheet follows the finger exactly; on release it either
 * slides away and `onClose` runs, or it settles back. The scrim just before the sheet (`.variety-scrim`) fades with it.
 *
 * Nothing here is needed to close the sheet: the close button, the scrim and Escape still work, and a browser without
 * pointer events simply has no drag. With "reduce motion" the sheet still follows the finger (the reader is moving it),
 * but closes and settles without the slide. Transforms and opacity only, so the drag stays smooth on low-end phones.
 */
export function useSheetDrag(sheetRef: RefObject<HTMLElement>, { enabled, onClose }: { enabled: boolean; onClose: () => void }) {
  // The latest onClose, so a drag that began before a re-render still calls the current one.
  const close = useRef(onClose);
  close.current = onClose;

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    const current = sheetRef.current;
    if (!enabled || !current || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    // The close button keeps its own tap.
    if ((event.target as Element).closest("button, a, input")) return;
    const sheet: HTMLElement = current;
    const handle = event.currentTarget;
    const pointerId = event.pointerId;
    const scrim = sheet.previousElementSibling instanceof HTMLElement && sheet.previousElementSibling.classList.contains("variety-scrim") ? sheet.previousElementSibling : null;
    const height = sheet.getBoundingClientRect().height || 1;
    const startY = event.clientY;
    let offset = 0;
    let dragging = false;
    let last = { y: event.clientY, t: event.timeStamp };
    let speed = 0;
    try { handle.setPointerCapture(pointerId); } catch { /* capture refused: moves outside the header are simply missed */ }

    const place = (y: number) => {
      sheet.style.transform = y ? `translateY(${y}px)` : "";
      if (scrim) scrim.style.opacity = y ? String(Math.max(0, 1 - y / height)) : "";
    };

    function move(next: PointerEvent) {
      if (next.pointerId !== pointerId) return;
      const travelled = next.clientY - startY;
      if (!dragging) {
        if (travelled < DEAD_ZONE) return;
        dragging = true;
        // The opening slide may still be running; stop it so the sheet sits under the finger.
        sheet.getAnimations?.().forEach((animation) => animation.cancel());
      }
      const elapsed = next.timeStamp - last.t;
      if (elapsed > 0) speed = (next.clientY - last.y) / elapsed;
      last = { y: next.clientY, t: next.timeStamp };
      offset = Math.max(0, travelled);
      place(offset);
    }

    function end(done: PointerEvent) {
      if (done.pointerId !== pointerId) return;
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      if (!dragging) return;
      const closing = done.type === "pointerup" && (offset > height * CLOSE_SHARE || speed > FLICK_SPEED);
      const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || typeof sheet.animate !== "function";
      const from = offset;
      if (closing) {
        if (still) { close.current(); return; }
        // `fill` holds the sheet off screen until React removes it, so it never flashes back.
        const duration = Math.max(120, SETTLE_MS * (1 - from / height));
        sheet.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${height}px)` }], { duration, easing: "ease-in", fill: "forwards" })
          .finished.then(() => close.current(), () => close.current());
        scrim?.animate([{ opacity: scrim.style.opacity || "1" }, { opacity: 0 }], { duration, easing: "ease-in", fill: "forwards" });
        return;
      }
      const scrimFrom = scrim?.style.opacity || "1";
      place(0);
      if (still) return;
      sheet.animate([{ transform: `translateY(${from}px)` }, { transform: "none" }], { duration: SETTLE_MS, easing: EASE });
      scrim?.animate([{ opacity: scrimFrom }, { opacity: 1 }], { duration: SETTLE_MS, easing: EASE });
    }

    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }

  return { onPointerDown };
}

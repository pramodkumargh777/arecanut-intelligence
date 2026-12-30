import { useEffect, useRef, useState } from "react";

/** How long a changed value stays marked; the CSS highlight fades out over the same time. */
export const CHANGE_FLASH_MS = 1200;

/**
 * True for a moment after `value` changes while the component stays on screen, such as when a background refresh
 * brings a new rate. The first render never flashes, so loading a page or switching variety stays calm.
 *
 * `scope` names what the value belongs to (the chosen variety, say). When the scope changes the value is expected to
 * change with it, so that change is taken in silently: a row that stays on screen across a variety switch must not be
 * marked as if a refresh had updated it.
 */
export function useChangeFlash(value: string, scope = "") {
  const previous = useRef({ value, scope });
  const [flashing, setFlashing] = useState(false);
  useEffect(() => {
    const last = previous.current;
    if (last.value === value && last.scope === scope) return;
    previous.current = { value, scope };
    if (last.scope !== scope) { setFlashing(false); return; }
    setFlashing(true);
    const timer = setTimeout(() => setFlashing(false), CHANGE_FLASH_MS);
    return () => clearTimeout(timer);
  }, [value, scope]);
  return flashing;
}

import { Check, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import type { CooperativeSource } from "../services/cooperative";
import { defineCopy, useLanguage, type Language } from "../services/language";
import { VARIETIES, VARIETY_GROUPS, type GrowerVariety, type VarietyGroup } from "../services/varieties";
import { usePhone } from "./usePhone";
import { useSheetDrag } from "./useSheetDrag";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export type VarietyPickerMode = "more" | "all";
export type VarietyBucket = "all" | "everyday" | VarietyGroup;

const SOURCE_KEYS: CooperativeSource[] = ["mamcos", "tss", "tms"];
const SOURCE_KN: Record<string, string> = { mamcos: "ಮ್ಯಾಮ್ಕೋಸ್", tss: "ಟಿಎಸ್‌ಎಸ್ ಟಿಎಸ್ಎಸ್", tms: "ಟಿಎಂಎಸ್ ಶಿರಸಿ" };

/** Kannada labels that use abbreviations or Roman numerals, paired with a brief clarifying hint. */
const CLARIFYING_KN: Record<string, string> = {
  "bt-rashi": "BT RASHI",
  "second-chali": "11-CHALI",
  "kempu-gotu": "K.G.",
  "laddu-bilegotu": "LA B GOT",
  "laddu-koka": "LA KOKA",
};

const COPY = defineCopy({
  kn: {
    dialogTitle: "ತಳಿ ಆರಿಸಿ",
    close: "ಮುಚ್ಚಿ",
    searchPlaceholder: "ತಳಿ ಹುಡುಕಿ (ಕನ್ನಡ / English)…",
    searchAria: "ತಳಿ ಹುಡುಕಿ",
    clearSearch: "ಹುಡುಕಾಟ ಅಳಿಸಿ",
    categoriesAria: "ತಳಿ ವಿಭಾಗಗಳು",
    everydayGroup: "ಸಾಮಾನ್ಯ ತಳಿಗಳು",
    buckets: {
      all: "ಎಲ್ಲಾ",
      everyday: "ಸಾಮಾನ್ಯ",
      rashi: "ರಾಶಿ",
      chali: "ಚಾಲಿ",
      bette: "ಬೆಟ್ಟೆ · ಗೋಟು",
      other: "ಇತರ",
      fresh: "ಹಸಿ",
    } as Record<VarietyBucket, string>,
    freshTag: "ಹಸಿ",
    noMatch: (q: string) => `"${q}" ಗೆ ಹೊಂದುವ ತಳಿ ಸಿಗಲಿಲ್ಲ.`,
    resetFilters: "ಎಲ್ಲಾ ತಳಿಗಳನ್ನು ತೋರಿಸಿ",
    resultsCount: (n: number) => `${n} ತಳಿಗಳು ಲಭ್ಯವಿವೆ`,
  },
  en: {
    dialogTitle: "Choose a variety",
    close: "Close",
    searchPlaceholder: "Search varieties…",
    searchAria: "Search varieties",
    clearSearch: "Clear search",
    categoriesAria: "Variety categories",
    everydayGroup: "Everyday varieties",
    buckets: {
      all: "All",
      everyday: "Everyday",
      rashi: "Rashi",
      chali: "Chali",
      bette: "Bette & gotu",
      other: "Other",
      fresh: "Fresh",
    } as Record<VarietyBucket, string>,
    freshTag: "Undried",
    noMatch: (q: string) => `No variety matches "${q}".`,
    resetFilters: "Show all varieties",
    resultsCount: (n: number) => `${n} ${n === 1 ? "variety" : "varieties"} available`,
  },
});

const normalizeText = (value: string) => value.toLowerCase().replace(/[.\-_/()·|]+/g, " ").replace(/\s+/g, " ").trim();
const compactText = (value: string) => value.toLowerCase().replace(/[.\-_/()·|\s]+/g, "");

export type VarietySection = {
  key: string;
  label: string;
  items: GrowerVariety[];
};

/**
 * Matches a variety across Kannada, English, URL slug, cooperative trade labels (e.g. "11-CHALI", "B.G."),
 * publishing cooperative names (MAMCOS, TSS, TMS), and group names.
 */
export function matchesVarietyQuery(item: GrowerVariety, rawQuery: string): boolean {
  const normalized = normalizeText(rawQuery);
  if (!normalized) return true;
  const tokens = normalized.split(" ").filter(Boolean);
  const group = VARIETY_GROUPS.find((entry) => entry.key === item.group);
  const sources = SOURCE_KEYS.filter((source) => item.labels[source]?.length);
  const codes = sources.flatMap((source) => item.labels[source] ?? []);
  const parts = [
    item.kn,
    item.en,
    item.key,
    ...codes,
    ...sources,
    ...sources.map((source) => SOURCE_KN[source] ?? ""),
    group?.kn ?? "",
    group?.en ?? "",
    item.group === "fresh" ? "hasi adike undried raw ಹಸಿ ಒಣಗಿಸದ" : "",
    item.group === "rashi" ? "kempu adike red ಕೆಂಪು" : "",
    item.group === "chali" ? "bili adike white ಬಿಳಿ" : "",
  ];
  const hayNorm = normalizeText(parts.join(" "));
  const hayCompact = compactText(parts.join(" "));
  return tokens.every((token) => hayNorm.includes(token) || hayCompact.includes(compactText(token)));
}

/**
 * Builds the grouped sections for the variety picker.
 * - In "more" mode with an empty query, everyday varieties are omitted (they sit right beside the button as pills).
 * - When typing a search query, all matching varieties (including everyday ones) are included so search is complete.
 */
export function buildVarietySections({
  mode,
  language,
  query,
  bucket,
}: {
  mode: VarietyPickerMode;
  language: Language;
  query: string;
  bucket: VarietyBucket;
}): VarietySection[] {
  const copy = COPY[language];
  const hasQuery = normalizeText(query).length > 0;
  const pool = VARIETIES.filter((item) => {
    if (hasQuery) return matchesVarietyQuery(item, query);
    if (mode === "more" && item.everyday) return false;
    if (bucket === "all") return true;
    if (bucket === "everyday") return Boolean(item.everyday);
    return !item.everyday && item.group === bucket;
  });

  const sections: VarietySection[] = [];
  if (mode === "all" || hasQuery) {
    const everydayItems = pool.filter((item) => item.everyday);
    if (everydayItems.length > 0 && (hasQuery || bucket === "all" || bucket === "everyday")) {
      sections.push({ key: "everyday", label: copy.everydayGroup, items: everydayItems });
    }
  }

  for (const group of VARIETY_GROUPS) {
    const items = pool.filter((item) => !item.everyday && item.group === group.key);
    if (items.length > 0) {
      sections.push({ key: group.key, label: language === "kn" ? group.kn : group.en, items });
    }
  }
  return sections;
}

/** Secondary hint shown beside a variety name when an abbreviation, fresh-weight basis, or cross-script search needs disambiguation. */
export function varietySecondaryHint(item: GrowerVariety, language: Language, query: string): string | null {
  const trimmed = query.trim();
  if (trimmed) {
    const lower = trimmed.toLowerCase();
    const primary = (language === "kn" ? item.kn : item.en).toLowerCase();
    if (!primary.includes(lower)) {
      const counterpart = language === "kn" ? item.en : item.kn;
      if (normalizeText(counterpart).includes(normalizeText(trimmed)) || compactText(counterpart).includes(compactText(trimmed))) {
        return counterpart;
      }
      const matchedCode = SOURCE_KEYS.flatMap((source) => item.labels[source] ?? [])
        .find((code) => normalizeText(code).includes(normalizeText(trimmed)) || compactText(code).includes(compactText(trimmed)));
      if (matchedCode) return matchedCode;
    }
  }
  if (item.group === "fresh") return COPY[language].freshTag;
  if (language === "kn" && CLARIFYING_KN[item.key]) return CLARIFYING_KN[item.key];
  return null;
}

const DESKTOP_MARGIN = 12;
const TOPBAR_CLEARANCE = 64;
const DESKTOP_MAX_WIDTH = 392;
const DESKTOP_MAX_HEIGHT = 420;

export function VarietyPicker({
  mode,
  selected,
  onSelect,
  moreLabel,
  labelledBy,
  images,
  defaultOpen = false,
}: {
  mode: VarietyPickerMode;
  selected: GrowerVariety;
  onSelect: (key: string) => void;
  moreLabel: string;
  labelledBy?: string;
  images?: Record<string, string>;
  defaultOpen?: boolean;
}) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const isPhone = usePhone();
  const baseId = useId();
  const dialogId = `${baseId}-dialog`;
  const listboxId = `${baseId}-listbox`;
  const titleId = `${baseId}-title`;
  const triggerTextId = `${baseId}-trigger-text`;

  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  const [bucket, setBucket] = useState<VarietyBucket>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});
  const [flippedUp, setFlippedUp] = useState(false);
  const [keyboardSheet, setKeyboardSheet] = useState(false);
  const [scrollCue, setScrollCue] = useState({ top: false, bottom: false });
  const [bucketCue, setBucketCue] = useState({ left: false, right: false });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bucketsRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const lastPointer = useRef({ x: -1, y: -1 });

  const buckets: VarietyBucket[] = useMemo(
    () => (mode === "all" ? ["all", "everyday", "rashi", "chali", "bette", "other", "fresh"] : ["all", "rashi", "chali", "bette", "other", "fresh"]),
    [mode],
  );

  const sections = useMemo(
    () => buildVarietySections({ mode, language, query, bucket }),
    [mode, language, query, bucket],
  );
  const flatItems = useMemo(() => sections.flatMap((section) => section.items), [sections]);

  const varietyName = (item: GrowerVariety) => (language === "kn" ? item.kn : item.en);

  function openMenu() {
    setQuery("");
    setBucket("all");
    const initialItems = buildVarietySections({ mode, language, query: "", bucket: "all" }).flatMap((section) => section.items);
    const currentIdx = initialItems.findIndex((item) => item.key === selected.key);
    setActiveIndex(currentIdx >= 0 ? currentIdx : 0);
    setOpen(true);
  }

  function closeMenu(restoreFocus = true) {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
    }
  }
  // On phones the sheet's header drags it down to close; the open keyboard layout is a floating card and stays put.
  const sheetDrag = useSheetDrag(dialogRef, { enabled: isPhone && !keyboardSheet, onClose: () => closeMenu(true) });

  function chooseItem(key: string) {
    setOpen(false);
    onSelect(key);
    requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
  }

  function updateBucketCues() {
    const el = bucketsRef.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setBucketCue((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }

  function updateScrollCues() {
    const el = listRef.current;
    if (el) {
      const top = el.scrollTop > 4;
      const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
      setScrollCue((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
    }
    updateBucketCues();
  }

  // Measure and clamp popover/sheet within the visible viewport across Windows, macOS, and mobile virtual keyboards.
  useBrowserLayoutEffect(() => {
    if (!open || typeof window === "undefined") return;

    function updatePosition() {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setOpen(false);
        return;
      }

      const vv = window.visualViewport;
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = vv ? vv.height : window.innerHeight;
      const vTop = vv ? vv.offsetTop : 0;

      if (isPhone) {
        const kbOpen = window.innerHeight - vh > 110;
        setKeyboardSheet(kbOpen);
        if (kbOpen) {
          setPanelStyle({
            top: `${Math.max(8, Math.round(vTop + 8))}px`,
            bottom: "auto",
            left: "8px",
            right: "8px",
            maxHeight: `${Math.max(180, Math.round(vh - 16))}px`,
          });
        } else {
          const ratio = vh < 420 ? 0.9 : 0.78;
          setPanelStyle({
            maxHeight: `${Math.min(520, Math.round(vh * ratio))}px`,
          });
        }
        setFlippedUp(false);
        updateScrollCues();
        return;
      }

      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setOpen(false);
        return;
      }

      const width = Math.min(DESKTOP_MAX_WIDTH, vw - DESKTOP_MARGIN * 2);
      const left = Math.max(DESKTOP_MARGIN, Math.min(Math.round(rect.left), vw - width - DESKTOP_MARGIN));
      // The panel grows out of its trigger (origin-aware), even when the screen edge pushes it sideways.
      const originX = Math.round(Math.min(Math.max(rect.left + Math.min(rect.width, width) / 2 - left, 12), width - 12));
      const spaceBelow = vTop + vh - rect.bottom - DESKTOP_MARGIN;
      const spaceAbove = rect.top - (vTop + TOPBAR_CLEARANCE);

      if (spaceBelow < 220 && spaceAbove < 220) {
        const top = Math.max(DESKTOP_MARGIN, Math.round(vTop + TOPBAR_CLEARANCE));
        const maxHeight = Math.max(140, Math.min(DESKTOP_MAX_HEIGHT, Math.floor(vTop + vh - top - DESKTOP_MARGIN)));
        setFlippedUp(false);
        setPanelStyle({
          width: `${width}px`,
          left: `${left}px`, ["--origin-x" as string]: `${originX}px`,
          top: `${top}px`,
          bottom: "auto",
          maxHeight: `${maxHeight}px`,
        });
      } else if (spaceBelow < 240 && spaceAbove > spaceBelow) {
        const maxHeight = Math.min(DESKTOP_MAX_HEIGHT, Math.floor(spaceAbove));
        setFlippedUp(true);
        setPanelStyle({
          width: `${width}px`,
          left: `${left}px`, ["--origin-x" as string]: `${originX}px`,
          bottom: `${Math.round(window.innerHeight - rect.top + 6)}px`,
          top: "auto",
          maxHeight: `${maxHeight}px`,
        });
      } else {
        const maxHeight = Math.min(DESKTOP_MAX_HEIGHT, Math.floor(spaceBelow));
        setFlippedUp(false);
        setPanelStyle({
          width: `${width}px`,
          left: `${left}px`, ["--origin-x" as string]: `${originX}px`,
          top: `${Math.round(rect.bottom + 6)}px`,
          bottom: "auto",
          maxHeight: `${maxHeight}px`,
        });
      }
      updateScrollCues();
    }

    updatePosition();
    const vv = window.visualViewport;
    window.addEventListener("resize", updatePosition, { passive: true });
    window.addEventListener("scroll", updatePosition, { passive: true });
    vv?.addEventListener("resize", updatePosition, { passive: true });
    vv?.addEventListener("scroll", updatePosition, { passive: true });
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition);
      vv?.removeEventListener("resize", updatePosition);
      vv?.removeEventListener("scroll", updatePosition);
    };
  }, [open, isPhone]);

  // Focus handling on open & body scroll lock on mobile sheet.
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const finePointer = window.matchMedia?.("(pointer: fine)").matches ?? true;
    const frame = requestAnimationFrame(() => {
      if (finePointer && !isPhone) {
        inputRef.current?.focus({ preventScroll: true });
      } else {
        dialogRef.current?.focus({ preventScroll: true });
      }
      const selectedEl = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
      selectedEl?.scrollIntoView({ block: "nearest" });
      updateScrollCues();
    });

    const prevOverflow = isPhone ? document.body.style.overflow : "";
    if (isPhone) document.body.style.overflow = "hidden";

    function onOutsideInteract(event: PointerEvent | FocusEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (dialogRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    }

    document.addEventListener("pointerdown", onOutsideInteract);
    document.addEventListener("focusin", onOutsideInteract);
    return () => {
      cancelAnimationFrame(frame);
      if (isPhone) document.body.style.overflow = prevOverflow;
      document.removeEventListener("pointerdown", onOutsideInteract);
      document.removeEventListener("focusin", onOutsideInteract);
    };
  }, [open, isPhone]);

  // Recompute scroll affordances whenever filtered items or language/buckets change.
  useEffect(() => {
    if (!open) return;
    updateScrollCues();
  }, [open, sections, language, query]);

  const resolvedActiveIndex = flatItems.length === 0 ? -1 : Math.min(activeIndex, flatItems.length - 1);

  function moveActive(nextIndex: number) {
    if (!flatItems.length) return;
    const bounded = ((nextIndex % flatItems.length) + flatItems.length) % flatItems.length;
    setActiveIndex(bounded);
    requestAnimationFrame(() => {
      const optionEl = document.getElementById(`${listboxId}-opt-${flatItems[bounded].key}`);
      optionEl?.scrollIntoView({ block: "nearest" });
    });
  }

  function handleDialogKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(resolvedActiveIndex + 1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(resolvedActiveIndex - 1);
      return;
    }
    if (event.key === "PageDown") {
      event.preventDefault();
      moveActive(Math.min(flatItems.length - 1, resolvedActiveIndex + 6));
      return;
    }
    if (event.key === "PageUp") {
      event.preventDefault();
      moveActive(Math.max(0, resolvedActiveIndex - 6));
      return;
    }
    if ((event.key === "Home" || event.key === "End") && document.activeElement !== inputRef.current) {
      event.preventDefault();
      moveActive(event.key === "Home" ? 0 : flatItems.length - 1);
      return;
    }
    if (event.key === "Enter") {
      const target = event.target as HTMLElement | null;
      // Allow buttons (bucket pills, close, reset) to handle Enter natively.
      if (target && target.tagName === "BUTTON" && !target.classList.contains("variety-option")) return;
      if (resolvedActiveIndex >= 0 && flatItems[resolvedActiveIndex]) {
        event.preventDefault();
        chooseItem(flatItems[resolvedActiveIndex].key);
      }
      return;
    }
    if (event.key === "Tab" && isPhone && dialogRef.current) {
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])"))
        .filter((el) => el.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function handleOptionPointerMove(event: ReactPointerEvent<HTMLButtonElement>, flatIdx: number) {
    if (event.pointerType !== "mouse") return;
    if (lastPointer.current.x === event.clientX && lastPointer.current.y === event.clientY) return;
    lastPointer.current = { x: event.clientX, y: event.clientY };
    if (resolvedActiveIndex !== flatIdx) setActiveIndex(flatIdx);
  }

  const activeItem = resolvedActiveIndex >= 0 ? flatItems[resolvedActiveIndex] : undefined;
  const activeOptionId = activeItem ? `${listboxId}-opt-${activeItem.key}` : undefined;
  const showBuckets = normalizeText(query).length === 0;

  let runningIdx = 0;
  const dialogNode = open ? (
    <>
      {isPhone && <div className="variety-scrim" aria-hidden="true" onClick={() => closeMenu(true)} />}
      <div
        ref={dialogRef}
        id={dialogId}
        role="dialog"
        aria-modal={isPhone || undefined}
        aria-labelledby={isPhone ? titleId : labelledBy}
        aria-label={!isPhone && !labelledBy ? copy.dialogTitle : undefined}
        tabIndex={-1}
        lang={language}
        style={panelStyle}
        onKeyDown={handleDialogKeyDown}
        className={`variety-popover${isPhone ? " is-sheet" : ""}${keyboardSheet ? " is-keyboard" : ""}${flippedUp ? " is-flipped" : ""}`}
      >
        {isPhone && (
          <div className="variety-sheet-head" onPointerDown={sheetDrag.onPointerDown}>
            <span className="variety-sheet-grabber" aria-hidden="true" />
            <strong id={titleId}>{copy.dialogTitle}</strong>
            <button type="button" className="icon-button variety-sheet-close" aria-label={copy.close} onClick={() => closeMenu(true)}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="variety-popover-top">
          <div className="variety-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              role="combobox"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-autocomplete="list"
              aria-expanded={true}
              aria-controls={listboxId}
              aria-activedescendant={activeOptionId}
              aria-label={copy.searchAria}
              placeholder={copy.searchPlaceholder}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
                if (listRef.current) listRef.current.scrollTop = 0;
              }}
            />
            {query && (
              <button
                type="button"
                className="variety-search-clear"
                aria-label={copy.clearSearch}
                onClick={() => {
                  setQuery("");
                  setActiveIndex(0);
                  inputRef.current?.focus({ preventScroll: true });
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          {showBuckets && (
            <div
              ref={bucketsRef}
              className={`variety-buckets${bucketCue.left ? " has-fade-left" : ""}${bucketCue.right ? " has-fade-right" : ""}`}
              role="group"
              aria-label={copy.categoriesAria}
              onScroll={updateBucketCues}
            >
              {buckets.map((key) => (
                <button
                  key={key}
                  type="button"
                  className="variety-bucket-pill"
                  aria-pressed={bucket === key}
                  onClick={(event) => {
                    setBucket(key);
                    setActiveIndex(0);
                    if (listRef.current) listRef.current.scrollTop = 0;
                    event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
                  }}
                >
                  {copy.buckets[key]}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={`variety-list-frame${scrollCue.top ? " has-scroll-top" : ""}${scrollCue.bottom ? " has-scroll-bottom" : ""}`}>
          <div
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label={copy.dialogTitle}
            className="variety-list"
            onScroll={updateScrollCues}
          >
            {sections.length === 0 ? (
              <div className="variety-empty">
                <p>{copy.noMatch(query.trim())}</p>
                <button
                  type="button"
                  className="button-secondary variety-reset-btn"
                  onClick={() => {
                    setQuery("");
                    setBucket("all");
                    setActiveIndex(0);
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                >
                  {copy.resetFilters}
                </button>
              </div>
            ) : (
              sections.map((section) => {
                const sectionHeadingId = `${baseId}-sec-${section.key}`;
                return (
                  <div key={section.key} role="group" aria-labelledby={sectionHeadingId} className="variety-section">
                    <div id={sectionHeadingId} className="variety-section-head" role="presentation">
                      <span>{section.label}</span>
                      <span className="variety-section-count" aria-hidden="true">{section.items.length}</span>
                    </div>
                    <div className="variety-section-items">
                      {section.items.map((item) => {
                        const flatIdx = runningIdx++;
                        const isSelected = item.key === selected.key;
                        const isActive = flatIdx === resolvedActiveIndex;
                        const sources = SOURCE_KEYS.filter((source) => item.labels[source]?.length);
                        const hint = varietySecondaryHint(item, language, query);
                        const thumb = images?.[item.key];
                        return (
                          <button
                            key={item.key}
                            id={`${listboxId}-opt-${item.key}`}
                            type="button"
                            role="option"
                            tabIndex={-1}
                            aria-selected={isSelected}
                            data-active={isActive || undefined}
                            className={`variety-option${isSelected ? " is-selected" : ""}${isActive ? " is-active" : ""}`}
                            onPointerMove={(event) => handleOptionPointerMove(event, flatIdx)}
                            onClick={() => chooseItem(item.key)}
                          >
                            {(isSelected || thumb) && (
                              <span className="variety-option-lead" aria-hidden="true">
                                {isSelected ? (
                                  <Check size={16} className="variety-option-check" />
                                ) : (
                                  <img src={thumb} alt="" width={20} height={20} loading="lazy" decoding="async" className="variety-option-thumb" />
                                )}
                              </span>
                            )}
                            <span className="variety-option-main">
                              <span className="variety-option-name">{varietyName(item)}</span>
                              {hint && <span className="variety-option-hint">{hint}</span>}
                            </span>
                            <span className="market-row-sources variety-option-sources" lang="en" aria-label={sources.map((s) => s.toUpperCase()).join(", ")}>
                              {sources.map((source) => (
                                <span key={source} data-source={source}>{source.toUpperCase()}</span>
                              ))}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {scrollCue.bottom && <div className="variety-scroll-hint" aria-hidden="true"><ChevronDown size={14} /></div>}
        </div>
        <span className="sr-only" role="status">{copy.resultsCount(flatItems.length)}</span>
      </div>
    </>
  ) : null;

  const renderedOverlay = dialogNode
    ? typeof document !== "undefined"
      ? createPortal(dialogNode, document.body)
      : dialogNode
    : null;

  if (mode === "all") {
    const selectedThumb = images?.[selected.key];
    return (
      <div className={`variety-phone${open ? " variety-phone-open" : ""}`}>
        <button
          ref={triggerRef}
          type="button"
          className="variety-phone-trigger"
          aria-labelledby={labelledBy ? `${labelledBy} ${triggerTextId}` : triggerTextId}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? dialogId : undefined}
          onClick={() => (open ? closeMenu(false) : openMenu())}
          onKeyDown={(event) => {
            if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !open) {
              event.preventDefault();
              openMenu();
            }
          }}
        >
          {selectedThumb && (
            <span className="variety-card-photo" aria-hidden="true">
              <img src={selectedThumb} alt="" width={24} height={24} loading="lazy" decoding="async" />
            </span>
          )}
          <span id={triggerTextId} className="variety-phone-name">{varietyName(selected)}</span>
          <ChevronDown size={16} aria-hidden="true" className="variety-trigger-chevron" />
        </button>
        {renderedOverlay}
      </div>
    );
  }

  const isMoreActive = !selected.everyday;
  return (
    <div className={`variety-more${isMoreActive ? " variety-more-active" : ""}`}>
      <button
        ref={triggerRef}
        type="button"
        className="variety-more-face"
        aria-label={isMoreActive ? `${moreLabel}: ${varietyName(selected)}` : moreLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={(event) => {
          if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !open) {
            event.preventDefault();
            openMenu();
          }
        }}
      >
        <span className="variety-more-label">{isMoreActive ? varietyName(selected) : moreLabel}</span>
        <ChevronDown size={14} aria-hidden="true" className="variety-trigger-chevron" />
      </button>
      {renderedOverlay}
    </div>
  );
}

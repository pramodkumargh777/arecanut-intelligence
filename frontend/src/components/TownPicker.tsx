import { Check, ChevronDown, Clock, MapPin, Search, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import type { CooperativeSource } from "../services/cooperative";
import { defineCopy, useLanguage, type Language } from "../services/language";
import { COOPERATIVE_NAMES, COOPERATIVE_ORDER, MARKET_PLACES, townSearch, type MarketPlace } from "../services/markets";
import { useRecentTowns } from "../services/myTown";
import { placeSpellings } from "../services/places";
import { usePhone } from "./usePhone";
import { useSheetDrag } from "./useSheetDrag";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export type TownMarketStatus = {
  /** Cooperative sources with a fresh published rate for the selected variety in this town. */
  activeCoops: CooperativeSource[];
  /** Cooperative sources in this town that publish the selected variety. */
  supportedCoops: CooperativeSource[];
  /** Whether the town has an APMC market yard. */
  hasApmc: boolean;
  /** True when loaded feeds confirm no cooperative or APMC rate exists for the selected variety here. */
  noDataForVariety: boolean;
};

const COPY = defineCopy({
  kn: {
    dialogTitle: "ಊರು ಆರಿಸಿ",
    close: "ಮುಚ್ಚಿ",
    searchPlaceholder: "ಊರು ಅಥವಾ ಜಿಲ್ಲೆ ಹುಡುಕಿ…",
    searchAria: "ಊರು ಅಥವಾ ಜಿಲ್ಲೆ ಹುಡುಕಿ",
    clearSearch: "ಹುಡುಕಾಟ ಅಳಿಸಿ",
    recentHeading: "ಇತ್ತೀಚಿನ / ನಿಮ್ಮ ಊರು",
    districtHeading: (name: string) => `${name} ಜಿಲ್ಲೆ`,
    noRate: "ದರ ಇಲ್ಲ",
    activeRateAria: "ಇಂದಿನ / ಇತ್ತೀಚಿನ ಸಹಕಾರಿ ದರ ಲಭ್ಯವಿದೆ",
    noMatch: (q: string) => `"${q}" ಹೆಸರಿನ ಊರು ಅಥವಾ ಜಿಲ್ಲೆ ಸಿಗಲಿಲ್ಲ.`,
    resetSearch: "ಎಲ್ಲಾ ಊರುಗಳನ್ನು ತೋರಿಸಿ",
    resultsCount: (n: number) => `${n} ಊರುಗಳು ಲಭ್ಯವಿವೆ`,
  },
  en: {
    dialogTitle: "Choose a town",
    close: "Close",
    searchPlaceholder: "Search town or district…",
    searchAria: "Search town or district",
    clearSearch: "Clear search",
    recentHeading: "Recent / your town",
    districtHeading: (name: string) => `${name} district`,
    noRate: "No rate",
    activeRateAria: "Recent cooperative rate available",
    noMatch: (q: string) => `No town or district matches "${q}".`,
    resetSearch: "Show all towns",
    resultsCount: (n: number) => `${n} ${n === 1 ? "town" : "towns"} available`,
  },
});

/** Ordered districts as they appear in MARKET_PLACES. */
const DISTRICTS = [...new Map(MARKET_PLACES.map((place) => [place.district.en, place.district])).values()];

const normalizeToken = (text: string) => text.toLocaleLowerCase("en-IN").normalize("NFC").replace(/[\s.\-_/()]+/g, " ").trim();
const compactToken = (text: string) => text.toLocaleLowerCase("en-IN").normalize("NFC").replace(/[\s.\-_/()]+/g, "");

/** Matches towns by Kannada/English name, older spellings (Shimoga, Tumkur, Mangalore), district, cooperative, or "APMC". */
export function filterTownPlaces(rawQuery: string): { towns: MarketPlace[]; bestSlug?: string } {
  const norm = normalizeToken(rawQuery);
  if (!norm) return { towns: MARKET_PLACES };
  const direct = townSearch(rawQuery);
  if (direct.towns.length > 0 && !norm.includes(" ")) {
    return { towns: direct.towns, bestSlug: direct.best?.slug };
  }
  const tokens = norm.split(" ").filter(Boolean);
  const towns = MARKET_PLACES.filter((place) => {
    const terms = [
      place.en,
      place.kn,
      place.slug,
      place.alias ?? "",
      ...placeSpellings(place.en),
      place.district.en,
      place.district.kn,
      place.apmc ? "apmc ಎಪಿಎಂಸಿ" : "",
      ...COOPERATIVE_ORDER.filter((source) => place.branches[source]).flatMap((source) => [COOPERATIVE_NAMES[source].en, COOPERATIVE_NAMES[source].kn]),
    ];
    const hayNorm = normalizeToken(terms.join(" "));
    const hayCompact = compactToken(terms.join(" "));
    return tokens.every((tok) => hayNorm.includes(tok) || hayCompact.includes(compactToken(tok)));
  });
  return { towns, bestSlug: direct.best?.slug ?? towns[0]?.slug };
}

/** Shows the matched English/historical alias when a reader searches in Latin or an older spelling (e.g. "Shimoga", "Mercara"). */
export function townSearchHint(place: MarketPlace, language: Language, rawQuery: string): string | null {
  const q = compactToken(rawQuery);
  if (!q) return null;
  const primary = compactToken(language === "kn" ? place.kn : place.en);
  if (primary.includes(q)) return null;
  if (place.alias && compactToken(place.alias).includes(q)) return place.alias;
  const counterpart = language === "kn" ? place.en : place.kn;
  if (compactToken(counterpart).includes(q)) return counterpart;
  const spelling = placeSpellings(place.en).find((entry) => compactToken(entry).includes(q));
  if (spelling) return place.alias ?? place.en;
  return null;
}

export type TownListSection = {
  key: string;
  label: string;
  kind: "recent" | "district";
  items: MarketPlace[];
};

export function buildTownSections({
  language,
  query,
  recent,
}: {
  language: Language;
  query: string;
  recent: MarketPlace[];
}): TownListSection[] {
  const copy = COPY[language];
  const hasQuery = normalizeToken(query).length > 0;
  const { towns } = filterTownPlaces(query);
  const allowed = new Set(towns.map((place) => place.slug));

  const sections: TownListSection[] = [];
  if (!hasQuery && recent.length > 0) {
    sections.push({
      key: "recent",
      label: copy.recentHeading,
      kind: "recent",
      items: recent,
    });
  }

  for (const district of DISTRICTS) {
    const items = MARKET_PLACES.filter((place) => place.district.en === district.en && allowed.has(place.slug));
    if (items.length > 0) {
      sections.push({
        key: district.en.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        label: copy.districtHeading(language === "kn" ? district.kn : district.en),
        kind: "district",
        items,
      });
    }
  }
  return sections;
}

type FlatEntry =
  | { idKey: "all"; slug: "" }
  | { idKey: string; slug: string; place: MarketPlace; sectionKind: "recent" | "district" };

const DESKTOP_MARGIN = 12;
const TOPBAR_CLEARANCE = 64;
const DESKTOP_MAX_WIDTH = 368;
const DESKTOP_MAX_HEIGHT = 360;

export function TownPicker({
  selected,
  onSelect,
  allTownsLabel,
  clearAriaLabel,
  labelledBy,
  triggerId = "home-town",
  townStatus,
  defaultOpen = false,
}: {
  selected: MarketPlace | undefined;
  onSelect: (slug: string) => void;
  allTownsLabel: string;
  clearAriaLabel: (placeName: string) => string;
  labelledBy?: string;
  triggerId?: string;
  townStatus?: Record<string, TownMarketStatus>;
  defaultOpen?: boolean;
}) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const isPhone = usePhone();
  const recentTowns = useRecentTowns();
  const baseId = useId();
  const dialogId = `${baseId}-town-dialog`;
  const listboxId = `${baseId}-town-listbox`;
  const titleId = `${baseId}-town-title`;
  const triggerTextId = `${baseId}-town-text`;

  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});
  const [flippedUp, setFlippedUp] = useState(false);
  const [keyboardSheet, setKeyboardSheet] = useState(false);
  const [scrollCue, setScrollCue] = useState({ top: false, bottom: false });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const lastPointer = useRef({ x: -1, y: -1 });

  const hasQuery = normalizeToken(query).length > 0;
  const sections = useMemo(
    () => buildTownSections({ language, query, recent: recentTowns }),
    [language, query, recentTowns],
  );

  const flatEntries: FlatEntry[] = useMemo(() => {
    const entries: FlatEntry[] = [];
    if (!hasQuery) entries.push({ idKey: "all", slug: "" });
    for (const section of sections) {
      for (const place of section.items) {
        entries.push({
          idKey: `${section.key}-${place.slug}`,
          slug: place.slug,
          place,
          sectionKind: section.kind,
        });
      }
    }
    return entries;
  }, [hasQuery, sections]);

  const placeName = (place: MarketPlace) => (language === "kn" ? place.kn : place.en);
  const selectedName = selected ? placeName(selected) : "";

  function openMenu() {
    setQuery("");
    const initialSections = buildTownSections({ language, query: "", recent: recentTowns });
    const initialEntries: FlatEntry[] = [
      { idKey: "all", slug: "" },
      ...initialSections.flatMap((section) =>
        section.items.map((place) => ({ idKey: `${section.key}-${place.slug}`, slug: place.slug, place, sectionKind: section.kind })),
      ),
    ];
    const targetSlug = selected?.slug ?? "";
    const idx = initialEntries.findIndex((entry) => entry.slug === targetSlug);
    setActiveIndex(idx >= 0 ? idx : 0);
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

  function chooseSlug(slug: string) {
    setOpen(false);
    onSelect(slug);
    requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
  }

  function updateScrollCues() {
    const el = listRef.current;
    if (!el) return;
    const top = el.scrollTop > 4;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setScrollCue((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
  }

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
            maxHeight: `${Math.min(500, Math.round(vh * ratio))}px`,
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
      } else if (spaceBelow < 230 && spaceAbove > spaceBelow) {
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

  useEffect(() => {
    if (!open) return;
    updateScrollCues();
  }, [open, sections]);

  const resolvedActiveIndex = flatEntries.length === 0 ? -1 : Math.min(activeIndex, flatEntries.length - 1);

  function moveActive(nextIndex: number) {
    if (!flatEntries.length) return;
    const bounded = ((nextIndex % flatEntries.length) + flatEntries.length) % flatEntries.length;
    setActiveIndex(bounded);
    requestAnimationFrame(() => {
      const optionEl = document.getElementById(`${listboxId}-opt-${flatEntries[bounded].idKey}`);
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
      moveActive(Math.min(flatEntries.length - 1, resolvedActiveIndex + 6));
      return;
    }
    if (event.key === "PageUp") {
      event.preventDefault();
      moveActive(Math.max(0, resolvedActiveIndex - 6));
      return;
    }
    if ((event.key === "Home" || event.key === "End") && document.activeElement !== inputRef.current) {
      event.preventDefault();
      moveActive(event.key === "Home" ? 0 : flatEntries.length - 1);
      return;
    }
    if (event.key === "Enter") {
      const target = event.target as HTMLElement | null;
      if (target && target.tagName === "BUTTON" && !target.classList.contains("variety-option")) return;
      if (resolvedActiveIndex >= 0 && flatEntries[resolvedActiveIndex]) {
        event.preventDefault();
        chooseSlug(flatEntries[resolvedActiveIndex].slug);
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

  const activeEntry = resolvedActiveIndex >= 0 ? flatEntries[resolvedActiveIndex] : undefined;
  const activeOptionId = activeEntry ? `${listboxId}-opt-${activeEntry.idKey}` : undefined;
  const selectedInRecent = Boolean(!hasQuery && selected && recentTowns.some((p) => p.slug === selected.slug));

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
        className={`variety-popover town-popover${isPhone ? " is-sheet" : ""}${keyboardSheet ? " is-keyboard" : ""}${flippedUp ? " is-flipped" : ""}`}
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
                const nextQuery = event.target.value;
                setQuery(nextQuery);
                if (normalizeToken(nextQuery).length > 0) {
                  const { bestSlug } = filterTownPlaces(nextQuery);
                  const nextSections = buildTownSections({ language, query: nextQuery, recent: recentTowns });
                  const nextPlaces = nextSections.flatMap((sec) => sec.items);
                  const bestIdx = bestSlug ? nextPlaces.findIndex((p) => p.slug === bestSlug) : 0;
                  setActiveIndex(bestIdx >= 0 ? bestIdx : 0);
                } else {
                  setActiveIndex(0);
                }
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
        </div>

        <div className={`variety-list-frame${scrollCue.top ? " has-scroll-top" : ""}${scrollCue.bottom ? " has-scroll-bottom" : ""}`}>
          <div
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label={copy.dialogTitle}
            className="variety-list town-list"
            onScroll={updateScrollCues}
          >
            {flatEntries.length === 0 ? (
              <div className="variety-empty">
                <p>{copy.noMatch(query.trim())}</p>
                <button
                  type="button"
                  className="button-secondary variety-reset-btn"
                  onClick={() => {
                    setQuery("");
                    setActiveIndex(0);
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                >
                  {copy.resetSearch}
                </button>
              </div>
            ) : (
              <>
                {!hasQuery && (() => {
                  const allIdx = runningIdx++;
                  const isSelected = !selected;
                  const isActive = allIdx === resolvedActiveIndex;
                  return (
                    <div className="variety-section-items town-all-section">
                      <button
                        id={`${listboxId}-opt-all`}
                        type="button"
                        role="option"
                        tabIndex={-1}
                        aria-selected={isSelected}
                        data-active={isActive || undefined}
                        className={`variety-option town-all-option${isSelected ? " is-selected" : ""}${isActive ? " is-active" : ""}`}
                        onPointerMove={(event) => handleOptionPointerMove(event, allIdx)}
                        onClick={() => chooseSlug("")}
                      >
                        <span className="variety-option-lead" aria-hidden="true">
                          {isSelected ? <Check size={16} className="variety-option-check" /> : <MapPin size={16} />}
                        </span>
                        <span className="variety-option-main">
                          <span className="variety-option-name">{allTownsLabel}</span>
                        </span>
                      </button>
                    </div>
                  );
                })()}

                {sections.map((section) => {
                  const sectionHeadingId = `${baseId}-town-sec-${section.key.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
                  return (
                    <div key={section.key} role="group" aria-labelledby={sectionHeadingId} className={`variety-section town-section town-section-${section.kind}`}>
                      <div id={sectionHeadingId} className={`variety-section-head town-district-head${section.kind === "recent" ? " is-recent" : ""}`} role="presentation">
                        <span className="town-head-title">
                          {section.kind === "recent" && <Clock size={14} aria-hidden="true" />}
                          <span>{section.label}</span>
                        </span>
                        {section.kind === "district" && (
                          <span className="variety-section-count" aria-hidden="true">{section.items.length}</span>
                        )}
                      </div>
                      <div className="variety-section-items">
                        {section.items.map((place) => {
                          const flatIdx = runningIdx++;
                          const idKey = `${section.key}-${place.slug}`;
                          const isSelected = selected?.slug === place.slug;
                          const ariaSelected = isSelected && (!selectedInRecent || section.kind === "recent");
                          const isActive = flatIdx === resolvedActiveIndex;
                          const status = townStatus?.[place.slug];
                          const hasLiveCoop = Boolean(status && status.activeCoops.length > 0);
                          const isQuiet = Boolean(status?.noDataForVariety);
                          const shownCoops = status ? status.supportedCoops : COOPERATIVE_ORDER.filter((source) => place.branches[source]);
                          const showApmc = status ? status.hasApmc : Boolean(place.apmc);
                          const aliasHint = townSearchHint(place, language, query);

                          return (
                            <button
                              key={idKey}
                              id={`${listboxId}-opt-${idKey}`}
                              type="button"
                              role="option"
                              tabIndex={-1}
                              aria-selected={ariaSelected}
                              data-active={isActive || undefined}
                              className={`variety-option town-option${isSelected ? " is-selected" : ""}${isActive ? " is-active" : ""}${isQuiet ? " is-quiet" : ""}`}
                              onPointerMove={(event) => handleOptionPointerMove(event, flatIdx)}
                              onClick={() => chooseSlug(place.slug)}
                            >
                              {isSelected && (
                                <span className="variety-option-lead" aria-hidden="true">
                                  <Check size={16} className="variety-option-check" />
                                </span>
                              )}
                              <span className="variety-option-main">
                                <span className="variety-option-name">{placeName(place)}</span>
                                {hasLiveCoop && (
                                  <span className="town-live-dot" title={copy.activeRateAria} aria-label={copy.activeRateAria} />
                                )}
                                {aliasHint && <span className="variety-option-hint">{aliasHint}</span>}
                              </span>
                              {isQuiet ? (
                                <span className="town-no-rate">{copy.noRate}</span>
                              ) : (
                                <span className="market-row-sources variety-option-sources" lang="en">
                                  {shownCoops.map((source) => (
                                    <span key={source} data-source={source} className={status && !status.activeCoops.includes(source) ? "is-muted-source" : undefined}>
                                      {COOPERATIVE_NAMES[source].en}
                                    </span>
                                  ))}
                                  {showApmc && <span data-source="apmc">APMC</span>}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
          {scrollCue.bottom && <div className="variety-scroll-hint" aria-hidden="true"><ChevronDown size={14} /></div>}
        </div>
        <span className="sr-only" role="status">{copy.resultsCount(sections.reduce((sum, s) => sum + s.items.length, 0))}</span>
      </div>
    </>
  ) : null;

  const renderedOverlay = dialogNode
    ? typeof document !== "undefined"
      ? createPortal(dialogNode, document.body)
      : dialogNode
    : null;

  return (
    <div className="town-controls">
      <span className={`town-pill${selected ? " town-pill-active" : ""}`}>
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          className="town-pill-face"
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
          <MapPin size={16} aria-hidden="true" />
          <span id={triggerTextId} className="town-pill-name">{selected ? selectedName : allTownsLabel}</span>
          <ChevronDown size={14} aria-hidden="true" className="variety-trigger-chevron" />
        </button>
      </span>
      {selected && (
        <button
          type="button"
          className="town-clear"
          aria-label={clearAriaLabel(selectedName)}
          onClick={() => onSelect("")}
        >
          <X size={16} aria-hidden="true" />
          <span className="town-clear-text">{allTownsLabel}</span>
        </button>
      )}
      {renderedOverlay}
    </div>
  );
}

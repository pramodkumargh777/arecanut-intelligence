import { Check, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { defineCopy, useLanguage } from "../services/language";
import { usePhone } from "./usePhone";
import { useSheetDrag } from "./useSheetDrag";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export type SelectOption = {
  value: string;
  label: string;
  /** Optional secondary note beside the label (e.g. district, date, or status). */
  hint?: string;
  /** Optional right-aligned market/cooperative badge styled with [data-source] tokens. */
  sourceBadge?: { key: string; text: string };
  /** Extra search terms (aliases, alternate script, codes). */
  keywords?: string[];
  disabled?: boolean;
  lang?: string;
};

export type SelectGroup = {
  key: string;
  label?: string;
  options: SelectOption[];
};

const COPY = defineCopy({
  kn: {
    choose: "ಆಯ್ಕೆ ಮಾಡಿ",
    close: "ಮುಚ್ಚಿ",
    searchPlaceholder: "ಹುಡುಕಿ…",
    searchAria: "ಆಯ್ಕೆಗಳನ್ನು ಹುಡುಕಿ",
    clearSearch: "ಹುಡುಕಾಟ ಅಳಿಸಿ",
    noMatch: (q: string) => `"${q}" ಗೆ ಹೊಂದುವ ಆಯ್ಕೆ ಸಿಗಲಿಲ್ಲ.`,
    resetSearch: "ಎಲ್ಲಾ ಆಯ್ಕೆಗಳನ್ನು ತೋರಿಸಿ",
    resultsCount: (n: number) => `${n} ಆಯ್ಕೆಗಳು ಲಭ್ಯವಿವೆ`,
  },
  en: {
    choose: "Choose an option",
    close: "Close",
    searchPlaceholder: "Search…",
    searchAria: "Search options",
    clearSearch: "Clear search",
    noMatch: (q: string) => `No option matches "${q}".`,
    resetSearch: "Show all options",
    resultsCount: (n: number) => `${n} ${n === 1 ? "option" : "options"} available`,
  },
});

const normText = (value: string) => value.toLocaleLowerCase("en-IN").normalize("NFC").replace(/[.\-_/()·|\s]+/g, " ").trim();
const compactText = (value: string) => value.toLocaleLowerCase("en-IN").normalize("NFC").replace(/[.\-_/()·|\s]+/g, "");

export function matchesSelectOption(option: SelectOption, groupLabel: string | undefined, rawQuery: string): boolean {
  const norm = normText(rawQuery);
  if (!norm) return true;
  const tokens = norm.split(" ").filter(Boolean);
  const parts = [option.label, option.value, option.hint ?? "", option.sourceBadge?.text ?? "", groupLabel ?? "", ...(option.keywords ?? [])];
  const hayNorm = normText(parts.join(" "));
  const hayCompact = compactText(parts.join(" "));
  return tokens.every((tok) => hayNorm.includes(tok) || hayCompact.includes(compactText(tok)));
}

const DESKTOP_MARGIN = 12;
const TOPBAR_CLEARANCE = 64;
const DESKTOP_MAX_HEIGHT = 360;

export function SelectPopover({
  value,
  onChange,
  options,
  groups,
  placeholder,
  disabled = false,
  searchable,
  searchPlaceholder,
  variant = "field",
  id,
  ariaLabel,
  labelledBy,
  sheetTitle,
  minWidth,
  maxWidth = 380,
  defaultOpen = false,
}: {
  value: string;
  onChange: (next: string) => void;
  options?: SelectOption[];
  groups?: SelectGroup[];
  placeholder?: string;
  disabled?: boolean;
  /** Auto-enabled when total options >= 8 unless explicitly set. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** "field" draws its own input border; "inline" sits inside a bordered parent (.fx-select, .period-select). */
  variant?: "field" | "inline";
  id?: string;
  ariaLabel?: string;
  labelledBy?: string;
  sheetTitle?: string;
  minWidth?: number;
  maxWidth?: number;
  defaultOpen?: boolean;
}) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const isPhone = usePhone();
  const baseId = useId();
  const dialogId = `${baseId}-sel-dialog`;
  const listboxId = `${baseId}-sel-listbox`;
  const titleId = `${baseId}-sel-title`;
  const triggerTextId = `${baseId}-sel-text`;

  const normalizedGroups: SelectGroup[] = useMemo(() => {
    if (groups && groups.length > 0) return groups.filter((g) => g.options.length > 0);
    return options && options.length > 0 ? [{ key: "default", options }] : [];
  }, [groups, options]);

  const allOptions = useMemo(() => normalizedGroups.flatMap((g) => g.options), [normalizedGroups]);
  const isSearchable = searchable ?? allOptions.length >= 8;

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

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  const filteredGroups = useMemo(() => {
    if (!isSearchable || normText(query).length === 0) return normalizedGroups;
    return normalizedGroups
      .map((group) => ({
        ...group,
        options: group.options.filter((opt) => matchesSelectOption(opt, group.label, query)),
      }))
      .filter((group) => group.options.length > 0);
  }, [normalizedGroups, isSearchable, query]);

  const flatOptions = useMemo(() => filteredGroups.flatMap((g) => g.options), [filteredGroups]);
  const enabledIndices = useMemo(
    () => flatOptions.flatMap((opt, idx) => (opt.disabled ? [] : [idx])),
    [flatOptions],
  );

  const selectedOption = useMemo(
    () => allOptions.find((opt) => opt.value === value),
    [allOptions, value],
  );
  const displayLabel = selectedOption?.label ?? placeholder ?? allOptions[0]?.label ?? "";

  function openMenu() {
    if (disabled || allOptions.length === 0) return;
    setQuery("");
    const currentIdx = allOptions.findIndex((opt) => opt.value === value && !opt.disabled);
    const fallbackIdx = allOptions.findIndex((opt) => !opt.disabled);
    setActiveIndex(currentIdx >= 0 ? currentIdx : Math.max(0, fallbackIdx));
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

  function chooseValue(nextValue: string) {
    setOpen(false);
    if (nextValue !== value) onChange(nextValue);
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

      const desiredMin = minWidth ?? (isSearchable ? 260 : 190);
      const width = Math.min(maxWidth, vw - DESKTOP_MARGIN * 2, Math.max(Math.round(rect.width), desiredMin));
      const left = Math.max(DESKTOP_MARGIN, Math.min(Math.round(rect.left), vw - width - DESKTOP_MARGIN));
      // The panel grows out of its trigger (origin-aware), even when the screen edge pushes it sideways.
      const originX = Math.round(Math.min(Math.max(rect.left + Math.min(rect.width, width) / 2 - left, 12), width - 12));
      const spaceBelow = vTop + vh - rect.bottom - DESKTOP_MARGIN;
      const spaceAbove = rect.top - (vTop + TOPBAR_CLEARANCE);

      if (spaceBelow < 200 && spaceAbove < 200) {
        const top = Math.max(DESKTOP_MARGIN, Math.round(vTop + TOPBAR_CLEARANCE));
        const maxH = Math.max(140, Math.min(DESKTOP_MAX_HEIGHT, Math.floor(vTop + vh - top - DESKTOP_MARGIN)));
        setFlippedUp(false);
        setPanelStyle({ width: `${width}px`, left: `${left}px`, ["--origin-x" as string]: `${originX}px`, top: `${top}px`, bottom: "auto", maxHeight: `${maxH}px` });
      } else if (spaceBelow < 220 && spaceAbove > spaceBelow) {
        const maxH = Math.min(DESKTOP_MAX_HEIGHT, Math.floor(spaceAbove));
        setFlippedUp(true);
        setPanelStyle({ width: `${width}px`, left: `${left}px`, ["--origin-x" as string]: `${originX}px`, bottom: `${Math.round(window.innerHeight - rect.top + 6)}px`, top: "auto", maxHeight: `${maxH}px` });
      } else {
        const maxH = Math.min(DESKTOP_MAX_HEIGHT, Math.floor(spaceBelow));
        setFlippedUp(false);
        setPanelStyle({ width: `${width}px`, left: `${left}px`, ["--origin-x" as string]: `${originX}px`, top: `${Math.round(rect.bottom + 6)}px`, bottom: "auto", maxHeight: `${maxH}px` });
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
  }, [open, isPhone, isSearchable, minWidth, maxWidth]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const finePointer = window.matchMedia?.("(pointer: fine)").matches ?? true;
    const frame = requestAnimationFrame(() => {
      if (isSearchable && finePointer && !isPhone) {
        inputRef.current?.focus({ preventScroll: true });
      } else if (!isSearchable) {
        listRef.current?.focus({ preventScroll: true });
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
  }, [open, isPhone, isSearchable]);

  useEffect(() => {
    if (!open) return;
    updateScrollCues();
  }, [open, filteredGroups]);

  const firstEnabledIdx = enabledIndices[0] ?? -1;
  const resolvedActiveIndex =
    !enabledIndices.length ? -1
    : flatOptions[activeIndex] && !flatOptions[activeIndex].disabled ? activeIndex
    : firstEnabledIdx;

  function stepEnabled(delta: number) {
    if (!enabledIndices.length) return;
    const pos = enabledIndices.indexOf(resolvedActiveIndex);
    const nextPos = pos < 0 ? (delta > 0 ? 0 : enabledIndices.length - 1) : ((pos + delta) % enabledIndices.length + enabledIndices.length) % enabledIndices.length;
    const nextIdx = enabledIndices[nextPos];
    setActiveIndex(nextIdx);
    requestAnimationFrame(() => {
      const optEl = document.getElementById(`${listboxId}-opt-${nextIdx}`);
      optEl?.scrollIntoView({ block: "nearest" });
    });
  }

  function jumpEnabled(toEnd: boolean) {
    if (!enabledIndices.length) return;
    const nextIdx = toEnd ? enabledIndices[enabledIndices.length - 1] : enabledIndices[0];
    setActiveIndex(nextIdx);
    requestAnimationFrame(() => {
      const optEl = document.getElementById(`${listboxId}-opt-${nextIdx}`);
      optEl?.scrollIntoView({ block: "nearest" });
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
      stepEnabled(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      stepEnabled(-1);
      return;
    }
    if (event.key === "PageDown") {
      event.preventDefault();
      stepEnabled(5);
      return;
    }
    if (event.key === "PageUp") {
      event.preventDefault();
      stepEnabled(-5);
      return;
    }
    if ((event.key === "Home" || event.key === "End") && document.activeElement !== inputRef.current) {
      event.preventDefault();
      jumpEnabled(event.key === "End");
      return;
    }
    if (event.key === "Enter" || (event.key === " " && document.activeElement !== inputRef.current)) {
      const target = event.target as HTMLElement | null;
      if (target && target.tagName === "BUTTON" && !target.classList.contains("variety-option")) return;
      const opt = resolvedActiveIndex >= 0 ? flatOptions[resolvedActiveIndex] : undefined;
      if (opt && !opt.disabled) {
        event.preventDefault();
        chooseValue(opt.value);
      }
      return;
    }
    if (event.key === "Tab" && isPhone && dialogRef.current) {
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), [tabindex='0']"))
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
    if (resolvedActiveIndex !== flatIdx && !flatOptions[flatIdx]?.disabled) setActiveIndex(flatIdx);
  }

  const activeOptionId = resolvedActiveIndex >= 0 ? `${listboxId}-opt-${resolvedActiveIndex}` : undefined;
  const resolvedSheetTitle = sheetTitle ?? ariaLabel ?? copy.choose;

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
        aria-label={!isPhone && !labelledBy ? resolvedSheetTitle : undefined}
        tabIndex={-1}
        lang={language}
        data-nosnippet=""
        style={panelStyle}
        onKeyDown={handleDialogKeyDown}
        className={`variety-popover select-popover${isPhone ? " is-sheet" : ""}${keyboardSheet ? " is-keyboard" : ""}${flippedUp ? " is-flipped" : ""}`}
      >
        {isPhone && (
          <div className="variety-sheet-head" onPointerDown={sheetDrag.onPointerDown}>
            <span className="variety-sheet-grabber" aria-hidden="true" />
            <strong id={titleId}>{resolvedSheetTitle}</strong>
            <button type="button" className="icon-button variety-sheet-close" aria-label={copy.close} onClick={() => closeMenu(true)}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        )}

        {isSearchable && (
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
                placeholder={searchPlaceholder ?? copy.searchPlaceholder}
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
          </div>
        )}

        <div className={`variety-list-frame${scrollCue.top ? " has-scroll-top" : ""}${scrollCue.bottom ? " has-scroll-bottom" : ""}`}>
          <div
            ref={listRef}
            id={listboxId}
            role="listbox"
            tabIndex={isSearchable ? undefined : -1}
            aria-label={resolvedSheetTitle}
            aria-activedescendant={!isSearchable ? activeOptionId : undefined}
            className="variety-list select-popover-list"
            onScroll={updateScrollCues}
          >
            {flatOptions.length === 0 ? (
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
              filteredGroups.map((group) => {
                const hasHeading = Boolean(group.label);
                const headingId = hasHeading ? `${baseId}-grp-${group.key.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : undefined;
                return (
                  <div
                    key={group.key}
                    role={hasHeading ? "group" : undefined}
                    aria-labelledby={headingId}
                    className="variety-section"
                  >
                    {hasHeading && (
                      <div id={headingId} className="variety-section-head" role="presentation">
                        <span>{group.label}</span>
                        <span className="variety-section-count" aria-hidden="true">{group.options.length}</span>
                      </div>
                    )}
                    <div className="variety-section-items">
                      {group.options.map((opt) => {
                        const flatIdx = runningIdx++;
                        const isSelected = opt.value === value;
                        const isActive = flatIdx === resolvedActiveIndex;
                        return (
                          <button
                            key={`${group.key}:${opt.value}`}
                            id={`${listboxId}-opt-${flatIdx}`}
                            type="button"
                            role="option"
                            tabIndex={-1}
                            disabled={opt.disabled}
                            aria-disabled={opt.disabled || undefined}
                            aria-selected={isSelected}
                            data-active={isActive || undefined}
                            className={`variety-option${isSelected ? " is-selected" : ""}${isActive ? " is-active" : ""}`}
                            onPointerMove={(event) => handleOptionPointerMove(event, flatIdx)}
                            onClick={() => { if (!opt.disabled) chooseValue(opt.value); }}
                          >
                            {isSelected && (
                              <span className="variety-option-lead" aria-hidden="true">
                                <Check size={16} className="variety-option-check" />
                              </span>
                            )}
                            <span className="variety-option-main">
                              <span className="variety-option-name" lang={opt.lang}>{opt.label}</span>
                              {opt.hint && <span className="variety-option-hint">{opt.hint}</span>}
                            </span>
                            {opt.sourceBadge && (
                              <span className="market-row-sources variety-option-sources" lang="en">
                                <span data-source={opt.sourceBadge.key}>{opt.sourceBadge.text}</span>
                              </span>
                            )}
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
        {isSearchable && <span className="sr-only" role="status">{copy.resultsCount(flatOptions.length)}</span>}
      </div>
    </>
  ) : null;

  const renderedOverlay = dialogNode
    ? typeof document !== "undefined"
      ? createPortal(dialogNode, document.body)
      : dialogNode
    : null;

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        value={value}
        disabled={disabled || allOptions.length === 0}
        aria-label={!labelledBy ? ariaLabel : undefined}
        aria-labelledby={labelledBy ? `${labelledBy} ${triggerTextId}` : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        className={variant === "inline" ? "select-inline-trigger" : "select-trigger"}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={(event) => {
          if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !open) {
            event.preventDefault();
            openMenu();
          }
        }}
      >
        {selectedOption?.sourceBadge && variant === "field" && (
          <span className="market-row-sources select-trigger-badge" lang="en" aria-hidden="true">
            <span data-source={selectedOption.sourceBadge.key}>{selectedOption.sourceBadge.text}</span>
          </span>
        )}
        <span id={triggerTextId} className="select-trigger-text" lang={selectedOption?.lang}>
          {displayLabel}
        </span>
        <ChevronDown size={14} aria-hidden="true" className="variety-trigger-chevron" />
      </button>
      {renderedOverlay}
    </>
  );
}

/**
 * A labelled dropdown control (.filter-control, .variety-select, .commodity-select, .fx-select).
 * Uses a <div> + <span id> instead of <label> so portal clicks never re-trigger the button.
 */
export function SelectField({
  label,
  className = "filter-control",
  dataNoSnippet,
  ...props
}: {
  label: string;
  className?: string;
  dataNoSnippet?: boolean;
} & Omit<ComponentProps<typeof SelectPopover>, "labelledBy" | "sheetTitle">) {
  const labelId = useId();
  const btnId = props.id ?? `${labelId}-btn`;
  return (
    <div className={className} {...(dataNoSnippet ? { "data-nosnippet": "" } : {})}>
      <span id={labelId} onClick={() => { if (!props.disabled) document.getElementById(btnId)?.focus(); }}>
        {label}
      </span>
      <SelectPopover {...props} id={btnId} labelledBy={labelId} sheetTitle={label} />
    </div>
  );
}


import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { MONTH_NAMES_EN_SHORT, MONTH_NAMES_KN } from "../../../shared/dates";
import { DEFAULT_COMMODITY } from "../../../shared/commodities";
import { api } from "../services/api";
import { agmarknetVarietyName } from "../services/agmarknetVarieties";
import { defineCopy, type Language } from "../services/language";
import type { MarketPlace } from "../services/markets";
import { changeSince, chartDomain, kramaQuotes, monotonePath, pastYearFigure, pastYears, segments, yearFigure, type DayQuote, type YearFigure } from "../services/onThisDay";
import { KRAMA_SOURCE } from "../services/apmcRates";
import { ErrorState } from "./State";

/** useLayoutEffect in the browser (measure before paint), useEffect on the server, where layout effects never run. */
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const COPY = defineCopy({
  en: {
    title: "On this day in past years",
    basis: (market: string, variety: string, krama: boolean) => `${market} APMC · ${variety} · modal price, AGMARKNET${krama ? " and KRAMA" : ""}`,
    variety: "Variety",
    thisYear: "This year",
    latest: (day: string) => `Latest report · ${day}`,
    week: (reports: number) => `Week average · ${reports} reports`,
    near: (day: string) => `Reported ${day}`,
    none: "No report that week",
    compare: (year: number, amount: string, higher: boolean) => `This year ${higher ? "▲" : "▼"} ${amount} vs ${year}`,
    sameShort: "Same as this year",
    same: (year: number) => `This year is the same as ${year}`,
    peak: (year: number, price: string) => `${year} high ${price}`, trough: (year: number, price: string) => `${year} low ${price}`,
    chartAria: (variety: string) => `${variety} price on this date each year. Use the left and right arrow keys to move between years.`,
    years: "Every year's rate",
    empty: "No past-year rates for this variety at this APMC.",
    note: "Modal price per quintal. Where a year has no report on the day, the average of that week (3 days either side) is shown. Rates are only at the dots; the line between years is a guide for the eye. A past rate is not a sign of the next one.",
    grades: (grades: string) => `AGMARKNET's grade name in earlier years: ${grades}.`,
    kramaNote: "Years marked KRAMA are KRAMA's report of the same APMC (Karnataka's agricultural marketing department), used where AGMARKNET has no report that week.",
    loading: "Loading past years", failed: "Past years could not be loaded.", retry: "Try again",
  },
  kn: {
    title: "ಇದೇ ದಿನ, ಹಿಂದಿನ ವರ್ಷಗಳು",
    basis: (market: string, variety: string, krama: boolean) => `${market} ಎಪಿಎಂಸಿ · ${variety} · ಮಾದರಿ ದರ, AGMARKNET${krama ? " ಮತ್ತು KRAMA" : ""}`,
    variety: "ತಳಿ",
    thisYear: "ಈ ವರ್ಷ",
    latest: (day: string) => `ಇತ್ತೀಚಿನ ವರದಿ · ${day}`,
    week: (reports: number) => `ವಾರದ ಸರಾಸರಿ · ${reports} ವರದಿ`,
    near: (day: string) => `${day} ವರದಿ`,
    none: "ಆ ವಾರ ವರದಿ ಇಲ್ಲ",
    compare: (year: number, amount: string, higher: boolean) => `${year}ರ ದರಕ್ಕೆ ಹೋಲಿಸಿದರೆ ಈ ವರ್ಷ ${higher ? "▲" : "▼"} ${amount}`,
    sameShort: "ಈ ವರ್ಷದಷ್ಟೇ",
    same: (year: number) => `ಈ ವರ್ಷದ ದರ ${year}ರಷ್ಟೇ`,
    peak: (year: number, price: string) => `${year} ಗರಿಷ್ಠ ${price}`, trough: (year: number, price: string) => `${year} ಕನಿಷ್ಠ ${price}`,
    chartAria: (variety: string) => `ಪ್ರತಿ ವರ್ಷ ಇದೇ ದಿನದ ${variety} ದರ. ವರ್ಷ ಬದಲಿಸಲು ಎಡ-ಬಲ ಬಾಣದ ಕೀಲಿಗಳನ್ನು ಬಳಸಿ.`,
    years: "ವರ್ಷವಾರು ದರ",
    empty: "ಈ ಎಪಿಎಂಸಿಯಲ್ಲಿ ಈ ತಳಿಯ ಹಿಂದಿನ ವರ್ಷಗಳ ದರ ಸಿಗಲಿಲ್ಲ.",
    note: "ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ ಮಾದರಿ ದರ. ಆ ದಿನ ವರದಿ ಇಲ್ಲದ ವರ್ಷಕ್ಕೆ ಆ ವಾರದ (ಹಿಂದೆ-ಮುಂದೆ 3 ದಿನ) ಸರಾಸರಿ. ದರಗಳು ಚುಕ್ಕೆಗಳಲ್ಲಿ ಮಾತ್ರ; ವರ್ಷಗಳ ನಡುವಿನ ರೇಖೆ ನೋಡಲು ನೆರವು ಮಾತ್ರ. ಹಿಂದಿನ ದರ ಮುಂದಿನ ದರದ ಸೂಚನೆ ಅಲ್ಲ.",
    grades: (grades: string) => `ಹಿಂದಿನ ವರ್ಷಗಳಲ್ಲಿ AGMARKNET ದರ್ಜೆ ಹೆಸರು: ${grades}.`,
    kramaNote: "KRAMA ಎಂದು ಗುರುತಿಸಿದ ವರ್ಷಗಳ ದರ ಇದೇ ಎಪಿಎಂಸಿಯ KRAMA (ರಾಜ್ಯ ಕೃಷಿ ಮಾರಾಟ ಇಲಾಖೆ) ವರದಿಯದು; ಆ ವಾರ AGMARKNET ವರದಿ ಇಲ್ಲದ್ದರಿಂದ.",
    loading: "ಹಿಂದಿನ ವರ್ಷಗಳ ದರ ಲೋಡ್ ಆಗುತ್ತಿದೆ", failed: "ಹಿಂದಿನ ವರ್ಷಗಳ ದರ ಲೋಡ್ ಆಗಲಿಲ್ಲ.", retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
  },
});

/** "4 ಡಿಸೆಂಬರ್" / "4 Dec". */
const dayMonth = (date: string, language: Language) => {
  const [, month, day] = date.split("-").map(Number);
  return `${day} ${(language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN_SHORT)[month - 1]}`;
};
const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const signed = (percent: number) => `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${Math.abs(percent).toFixed(1)}%`;

/** One slot of the chart, oldest year first; the last is this year's latest report when there is one. */
type Slot = { year: number; price: number | null; figure?: YearFigure; now?: { date: string } };

function when(slot: Slot, language: Language) {
  const copy = COPY[language];
  if (slot.now) return copy.latest(dayMonth(slot.now.date, language));
  const figure = slot.figure!;
  const text = figure.kind === "day" ? dayMonth(figure.target, language) : figure.kind === "near" ? copy.near(dayMonth(figure.date!, language))
    : figure.kind === "week" ? copy.week(figure.reports) : copy.none;
  return figure.via === "krama" ? `${text} · KRAMA` : text;
}

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The chart's pixel height for its width: 200 px on phones (readout and chart fit one screen), up to 300 px on desktops. */
const chartHeight = (width: number) => Math.round(Math.min(300, Math.max(200, width * 0.3)));

const PAD = { top: 34, bottom: 52, side: 22 };
/** Wide cards get a right-hand gutter where this year's price tag sits beside its point, as on a stock chart. */
const TAG_GUTTER = 118;
/** A card at least this wide lays the readout and year list beside the chart instead of above and below it. */
const WIDE_CARD = 820;

/**
 * The y pixel of each slot's price, animated between varieties: when the prices change and the same years have values,
 * the curve glides to its new shape (ease-out, 650 ms) instead of jumping. Width changes and reduced motion snap.
 */
function useMorph(target: (number | null)[], width: number) {
  const [drawn, setDrawn] = useState(target);
  const current = useRef(target);
  const lastWidth = useRef(width);
  const key = target.map((value) => value === null ? "-" : Math.round(value)).join(",");
  useEffect(() => {
    const from = current.current;
    const sameShape = from.length === target.length && from.every((value, index) => (value === null) === (target[index] === null));
    if (!sameShape || lastWidth.current !== width || prefersReducedMotion()) {
      lastWidth.current = width; current.current = target; setDrawn(target); return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 650), eased = 1 - Math.pow(1 - t, 4);
      const next = target.map((value, index) => value === null ? null : from[index]! + (value - from[index]!) * eased);
      current.current = next; setDrawn(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // The key stands for the target's values; the array itself is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, width]);
  return drawn;
}

/**
 * An element's size in CSS pixels, kept current as it resizes. A callback ref, so it follows the element when the
 * layout swaps it for another (stacked to side-by-side), which a ref observed once would miss.
 */
function useSize<T extends HTMLElement>(initialWidth = 340) {
  const [node, setNode] = useState<T | null>(null);
  const [size, setSize] = useState({ width: initialWidth, height: 0 });
  useBrowserLayoutEffect(() => {
    if (!node) return;
    const read = () => setSize({ width: Math.max(260, Math.round(node.clientWidth)), height: Math.round(node.clientHeight) });
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, size] as const;
}

/** Variety tabs with a pill that slides to the selected one (a plain filled tab until the pill has been measured). */
export function VarietyTabs({ items, selected, onSelect, label }: { items: { name: string; label: string }[]; selected: string; onSelect: (name: string) => void; label: string }) {
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  // A soft fade on whichever side still has tabs to scroll to, so a cut-off tab reads as "more this way".
  const measure = () => {
    const node = strip.current;
    if (node) setEdges({ left: node.scrollLeft > 2, right: node.scrollLeft + node.clientWidth < node.scrollWidth - 2 });
  };
  useBrowserLayoutEffect(() => {
    const node = refs.current.get(selected);
    if (node) setPill({ left: node.offsetLeft, width: node.offsetWidth });
    // Bring the chosen tab into view by scrolling the strip sideways only. scrollIntoView would also scroll the page
    // whenever the card sits partly below the fold, so a town page opened on a laptop jumped past its own title.
    const box = strip.current;
    if (node && box) {
      const left = node.offsetLeft < box.scrollLeft ? node.offsetLeft
        : node.offsetLeft + node.offsetWidth > box.scrollLeft + box.clientWidth ? node.offsetLeft + node.offsetWidth - box.clientWidth : box.scrollLeft;
      if (left !== box.scrollLeft) box.scrollTo?.({ left, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    measure();
  }, [selected, items.length]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  return <div ref={strip} onScroll={measure} className={`otd-tabs${pill ? " has-pill" : ""}${edges.left ? " fade-left" : ""}${edges.right ? " fade-right" : ""}`} role="group" aria-label={label}>
    {pill && <span className="otd-tabs-pill" aria-hidden="true" style={{ transform: `translateX(${pill.left}px)`, width: pill.width }} />}
    {items.map((item) => <button type="button" key={item.name} ref={(node) => { if (node) refs.current.set(item.name, node); else refs.current.delete(item.name); }}
      aria-pressed={item.name === selected} onClick={() => onSelect(item.name)}>{item.label}</button>)}
  </div>;
}

/**
 * The town's APMC price on today's date in each of the last five years and this year's latest report, as a smooth line
 * through the years with a soft fill, a dashed beam at this year's price, high and low callouts, and a readout that
 * compares the selected year with this year (the latest past year when idle). The selection follows the cursor, a finger,
 * the arrow keys or the year list. On a wide card the readout and year list sit beside the chart; on a phone they stack.
 * APMC only, one market and one variety: cooperative history is not stored back that far. Each year is AGMARKNET's
 * report, or, where AGMARKNET has none that week, KRAMA's report of the same APMC, labelled; never a mix within a year.
 */
export function OnThisDay({ place, varieties, latest, today, language }: {
  place: MarketPlace; varieties: { name: string; grade?: string | null }[];
  latest: Record<string, { date: string; price: number | null } | undefined>; today: string; language: Language;
}) {
  const copy = COPY[language];
  const [selectedVariety, setSelectedVariety] = useState<string | null>(null);
  const variety = varieties.find((item) => item.name === selectedVariety) ?? varieties[0];
  // Look-ups go by market id, which the database answers from its (market, date) index (see vite.config.ts marketId).
  const markets = useQuery({ queryKey: ["markets", DEFAULT_COMMODITY], queryFn: () => api.markets(DEFAULT_COMMODITY), staleTime: 3_600_000 });
  const marketId = Array.isArray(markets.data) ? markets.data.find((market) => market.name === place.apmc)?.id : undefined;
  const years = pastYears(today);
  const results = useQueries({ queries: years.map((year) => ({
    queryKey: ["on-this-day", marketId, variety?.name, year.from, year.to],
    queryFn: () => api.prices({ commodity: DEFAULT_COMMODITY, market_id: marketId, variety: variety!.name, from: year.from, to: year.to, limit: "50", include_count: "false" }),
    enabled: Boolean(marketId && variety),
    // Past years' reports do not change; while another variety loads, the last one stays drawn so the curve can morph.
    staleTime: 12 * 3_600_000, placeholderData: keepPreviousData,
  })) });
  // Years where AGMARKNET has no report of the variety that week (its feed has only about half of 2025's market days) ask
  // KRAMA, the state's own APMC reports, for the same APMC and week. Only those years: the look-up reads every market's
  // rows for its dates. Not keyed by variety, so switching varieties reuses it.
  const gaps = years.map((year, index) => {
    const result = results[index];
    const rows = result?.data?.data;
    return Boolean(variety && Array.isArray(rows) && !result.isPlaceholderData && yearFigure(year, rows as DayQuote[], variety.name, variety.grade).kind === "none");
  });
  const krama = useQueries({ queries: years.map((year, index) => ({
    queryKey: ["on-this-day-krama", place.apmc, year.from, year.to],
    queryFn: () => api.arrivalDays({ market: place.apmc!, from: year.from, to: year.to, source: KRAMA_SOURCE }),
    enabled: Boolean(place.apmc) && gaps[index],
    staleTime: 12 * 3_600_000, retry: false,
  })) });
  const [cardRef, { width: cardWidth }] = useSize<HTMLElement>(360);
  const [stageRef, { width }] = useSize<HTMLDivElement>();
  const [sideRef, { height: sideHeight }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  // Where the mouse last moved. A row is chosen only when the mouse really moves onto it: when the list shifts under a
  // resting pointer the browser reports the move again at the same spot, and acting on that made rows take turns.
  const lastMove = useRef("");
  const wide = cardWidth >= WIDE_CARD;

  // KRAMA is waited for (a gap year would otherwise show "no report" and then change), but its failure only leaves the gap.
  const ready = !markets.isPending && results.every((result) => result?.data !== undefined) && !krama.some((query) => query?.isLoading);
  const updating = results.some((result) => result?.isPlaceholderData || result?.isFetching);
  const failed = markets.isError || results.some((result) => result?.isError && result.data === undefined);
  const slots: Slot[] = useMemo(() => {
    if (!variety) return [];
    const past = years.map((year, index) => {
      const rows = results[index]?.data?.data;
      const kramaRows = gaps[index] && place.apmc ? krama[index]?.data?.rows : undefined;
      const figure = pastYearFigure(year, Array.isArray(rows) ? rows as DayQuote[] : [],
        Array.isArray(kramaRows) ? kramaQuotes(kramaRows, place.apmc!) : undefined, variety.name, variety.grade);
      return { year: figure.year, price: figure.price, figure };
    }).reverse();
    const now = latest[variety.name];
    return now?.price != null && now.price > 0 ? [...past, { year: Number(now.date.slice(0, 4)), price: now.price, now: { date: now.date } }] : past;
    // Query data objects are stable per query; years follow today; gaps follow results and the variety.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variety?.name, variety?.grade, today, latest, place.apmc, gaps.join(), ...results.map((result) => result?.data), ...krama.map((query) => query?.data)]);

  // Beside the readout and list (wide card), the chart is as tall as that column, within 260–440 px.
  const height = wide && sideHeight ? Math.round(Math.min(440, Math.max(260, sideHeight))) : chartHeight(width);
  const nowIndex = slots.findIndex((slot) => slot.now);
  const tag = wide && nowIndex >= 0;
  const plot = { left: PAD.side, right: width - (tag ? TAG_GUTTER : PAD.side), top: PAD.top, bottom: height - PAD.bottom };
  const domain = chartDomain(slots.map((slot) => slot.price));
  const x = (index: number) => slots.length < 2 ? (plot.left + plot.right) / 2 : plot.left + (plot.right - plot.left) * index / (slots.length - 1);
  const y = (price: number) => !domain ? plot.bottom : plot.bottom - (plot.bottom - plot.top) * (price - domain.low) / (domain.high - domain.low);
  const drawn = useMorph(slots.map((slot) => slot.price === null ? null : y(slot.price)), width);

  if (!place.apmc || !variety || (!marketId && !markets.isPending)) return null;

  const nowSlot = nowIndex >= 0 ? slots[nowIndex] : null;
  const nowPrice = nowSlot?.price ?? null;
  const known = slots.map((slot, index) => ({ slot, index })).filter(({ slot }) => slot.price !== null);
  const lastPast = known.filter(({ slot }) => !slot.now).at(-1)?.index ?? null;
  const selected = hover !== null && slots[hover]?.price !== null ? hover : lastPast ?? (nowIndex >= 0 ? nowIndex : null);
  const pick = (target: number) => {
    if (!known.length) return;
    setHover(known.reduce((best, item) => Math.abs(item.index - target) < Math.abs(best.index - target) ? item : best).index);
  };
  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    pick(Math.round((event.clientX - box.left - plot.left) / Math.max(1, plot.right - plot.left) * (slots.length - 1)));
  };
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const order = known.map((item) => item.index), at = order.indexOf(selected ?? -1);
    const next = event.key === "ArrowLeft" ? order[Math.max(0, at - 1)] : event.key === "ArrowRight" ? order[Math.min(order.length - 1, at + 1)]
      : event.key === "Home" ? order[0] : event.key === "End" ? order.at(-1) : undefined;
    if (next === undefined) return;
    event.preventDefault(); setHover(next);
  };

  const prices = known.map(({ slot }) => slot.price!);
  const high = known.length > 1 ? known.find(({ slot }) => slot.price === Math.max(...prices))! : null;
  const low = known.length > 1 ? known.find(({ slot }) => slot.price === Math.min(...prices))! : null;
  const runs = segments(drawn.map((value, index) => value === null ? null : { x: x(index), y: value }));
  const selectedSlot = selected !== null ? slots[selected] : null;
  const change = selectedSlot && !selectedSlot.now ? changeSince(selectedSlot.price, nowPrice) : null;
  // KRAMA's own grade names ("Average") are not AGMARKNET's, so only AGMARKNET years count here.
  const oldGrades = [...new Set(slots.map((slot) => slot.figure?.via ? undefined : slot.figure?.grade).filter((grade): grade is string => !!grade && grade !== variety.grade))];
  const viaKrama = ready && slots.some((slot) => slot.figure?.via === "krama");
  const name = (label: string) => agmarknetVarietyName(label, language);
  const anchor = (px: number) => px < width * 0.16 ? "start" : px > width * 0.84 ? "end" : "middle";
  // Callouts for the highest and lowest year, except the selected one: the readout already shows it.
  const callouts = [high && high.index !== selected && drawn[high.index] !== null ? { key: "high", index: high.index, text: copy.peak(high.slot.year, rupees(high.slot.price!)), y: drawn[high.index]! - 14 } : null,
    low && low.index !== high?.index && low.index !== selected && drawn[low.index] !== null ? { key: "low", index: low.index, text: copy.trough(low.slot.year, rupees(low.slot.price!)), y: drawn[low.index]! + 22 } : null]
    .filter((item): item is { key: string; index: number; text: string; y: number } => !!item);
  // No past year has a report (an APMC with a short AGMARKNET history, or a local database without the backfill): say so
  // in one line instead of drawing an empty chart with five "no report" rows.
  const empty = ready && !known.some(({ slot }) => !slot.now);
  const yearLabel = (slot: Slot) => slot.now ? `${copy.thisYear} · ${slot.year}` : String(slot.year);

  const readout = <div className={`otd-readout${ready ? "" : " is-loading"}`} aria-live="polite">
    {ready && selectedSlot && selectedSlot.price !== null ? <>
      <div className="otd-stat" key={`s-${variety.name}-${selected}`}>
        <span className="otd-stat-label">{selectedSlot.now ? copy.thisYear : selectedSlot.year}</span>
        <strong className="otd-stat-price">{rupees(selectedSlot.price)}</strong>
        {/* Every year's caption in one cell, only the selected one shown: the readout keeps the height of the longest, so
            the chart under it (on phones) stays put as the selection moves. */}
        <span className="otd-stat-meta otd-meta-stack">{known.map(({ slot, index }) => <span key={index}
          className={index === selected ? undefined : "is-sizer"} aria-hidden={index === selected ? undefined : true}>{when(slot, language)}</span>)}</span>
      </div>
      {nowSlot && !selectedSlot.now && <div className="otd-stat is-now" key={`n-${variety.name}`}>
        <span className="otd-stat-label">{copy.thisYear}</span>
        <strong className="otd-stat-price">{rupees(nowPrice!)}</strong>
        <span className="otd-stat-meta">{copy.near(dayMonth(nowSlot.now!.date, language))}</span>
      </div>}
      {/* Up (this year higher) in green, down in red: the site's own rise and fall colours (sell-or-hold page). */}
      {change && <div className={`otd-delta${change.amount > 0 ? " is-up" : change.amount < 0 ? " is-down" : ""}`}>
        <span className="sr-only">{change.amount === 0 ? copy.same(selectedSlot.year) : copy.compare(selectedSlot.year, rupees(Math.abs(change.amount)), change.amount > 0)} </span>
        {change.amount === 0 ? <span aria-hidden="true">{copy.sameShort}</span>
          : <span aria-hidden="true">{copy.thisYear} <span className="otd-move">{change.amount > 0 ? "▲" : "▼"} {rupees(Math.abs(change.amount))}</span></span>}
        {change.amount !== 0 && <span className="otd-percent" aria-hidden="true">{signed(change.percent)}</span>}
      </div>}
      {/* This year chosen: the comparison row keeps its place, empty, so the readout (and the list under it) never moves. */}
      {!change && nowSlot && <div className="otd-delta is-empty" aria-hidden="true"><span>&nbsp;</span><span className="otd-percent">&nbsp;</span></div>}
    </> : <div className="otd-stat"><span className="otd-stat-label">{copy.loading}</span><strong className="otd-stat-price otd-shimmer">&nbsp;</strong><span className="otd-stat-meta">&nbsp;</span></div>}
  </div>;

  // Every year's figure, newest first; choosing a row selects that year on the chart.
  const yearList = ready && <ol className="otd-list">{[...slots].map((slot, index) => ({ slot, index })).reverse().map(({ slot, index }) =>
    <li key={slot.year}><button type="button" className={`otd-row${index === selected ? " is-selected" : ""}${slot.now ? " is-now" : ""}`}
      disabled={slot.price === null} aria-pressed={index === selected} onClick={() => setHover(index)}
      onPointerMove={(event) => {
        const at = `${event.clientX},${event.clientY}`;
        if (event.pointerType !== "mouse" || at === lastMove.current) return;
        lastMove.current = at;
        if (wide && slot.price !== null && index !== hover) setHover(index);
      }}>
      <span className="otd-row-year">{yearLabel(slot)}<span className="otd-row-meta">{when(slot, language)}</span></span>
      <span className="otd-row-price">{slot.price !== null ? rupees(slot.price) : "—"}</span>
    </button></li>)}</ol>;

  const chart = <div className={`otd-stage${updating ? " is-updating" : ""}`} ref={stageRef} style={{ height }}>
    {ready && known.length > 0 && <svg className="otd-svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        <linearGradient id="otd-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.26" /><stop offset="55%" stopColor="currentColor" stopOpacity="0.09" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="otd-column" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0" /><stop offset="35%" stopColor="currentColor" stopOpacity="0.12" />
          <stop offset="80%" stopColor="currentColor" stopOpacity="0.12" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
        <filter id="otd-glow" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      {/* Dot grid: faint points where four price rows meet each year's column, instead of ruled lines. */}
      <g className="otd-grid">{[0, 1, 2, 3].flatMap((row) => slots.map((_, index) =>
        <circle key={`${row}-${index}`} cx={x(index)} cy={plot.top + (plot.bottom - plot.top) * row / 3} r="1.1" />))}</g>
      {nowPrice !== null && drawn[nowIndex] !== null && <line className="otd-beam" x1={plot.left - 10} x2={tag ? plot.right + 12 : plot.right + 10} y1={drawn[nowIndex]!} y2={drawn[nowIndex]!} />}
      {runs.map((run) => {
        const line = monotonePath(run.values);
        const area = run.values.length > 1 ? `${line}L${run.values.at(-1)!.x},${plot.bottom + 18}L${run.values[0].x},${plot.bottom + 18}Z` : "";
        return <g key={run.start}>
          {area && <path className="otd-area" d={area} fill="url(#otd-fill)" />}
          {run.values.length > 1 && <path className="otd-line-glow" d={line} filter="url(#otd-glow)" />}
          {run.values.length > 1 && <path className="otd-line" d={line} pathLength={1} />}
        </g>;
      })}
      {drawn.map((value, index) => value === null || slots[index].now ? null : <circle key={index} className="otd-dot" cx={x(index)} cy={value} r="3.5" />)}
      {nowIndex >= 0 && drawn[nowIndex] !== null && <g className="otd-beacon" transform={`translate(${x(nowIndex)} ${drawn[nowIndex]})`}>
        <circle className="otd-beacon-ring" r="6" /><circle className="otd-beacon-ring otd-beacon-ring-late" r="6" /><circle className="otd-beacon-core" r="5" />
      </g>}
      {/* The selection: a soft column and hairline at the year, then a knob on its point; they glide between years. */}
      {selected !== null && drawn[selected] !== null && <>
        <g className="otd-cursor" style={{ transform: `translate(${x(selected)}px, 0px)` }}>
          <rect className="otd-cursor-column" x={-12} y={plot.top - 12} width={24} height={plot.bottom - plot.top + 26} rx={12} fill="url(#otd-column)" />
          <line className="otd-cursor-line" x1={0} x2={0} y1={plot.top - 8} y2={plot.bottom + 12} />
        </g>
        <g className={`otd-knob${slots[selected].now ? " is-now" : ""}`} style={{ transform: `translate(${x(selected)}px, ${drawn[selected]}px)` }}>
          <circle className="otd-knob-halo" r={11} /><circle className="otd-knob-core" r={5.5} />
        </g>
      </>}
      {callouts.map((item) => <text key={item.key} className="otd-callout" x={x(item.index)} y={item.y} textAnchor={anchor(x(item.index))}>{item.text}</text>)}
      {slots.map((slot, index) => <text key={slot.year} className={`otd-year${index === selected ? " is-selected" : ""}${slot.price === null ? " is-missing" : ""}`}
        x={x(index)} y={height - 14} textAnchor="middle">{slot.year}</text>)}
    </svg>}
    {!ready && <div className="otd-skeleton" aria-label={copy.loading} />}
    {/* This year's price tag, in the gutter beside its point (wide cards); on phones the readout carries it. */}
    {ready && tag && drawn[nowIndex] !== null && <span className="otd-tag" style={{ transform: `translate(${plot.right + 16}px, ${drawn[nowIndex]}px)` }} aria-hidden="true">
      <span className="otd-tag-label">{copy.thisYear}</span>{rupees(nowPrice!)}</span>}
    {ready && known.length > 0 && <div className="otd-scrub" tabIndex={0} role="slider" aria-label={copy.chartAria(name(variety.name))}
      aria-valuemin={slots[0].year} aria-valuemax={slots.at(-1)!.year} aria-valuenow={selectedSlot?.year}
      aria-valuetext={selectedSlot && selectedSlot.price !== null ? `${selectedSlot.now ? copy.thisYear : selectedSlot.year}: ${rupees(selectedSlot.price)}` : undefined}
      style={{ right: tag ? TAG_GUTTER - 30 : 0 }}
      onPointerDown={scrub} onPointerMove={(event) => { if (event.pointerType === "mouse" || event.buttons) scrub(event); }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") setHover(null); }} onKeyDown={step} />}
  </div>;

  return <section className={`rate-card otd${wide ? " is-wide" : ""}`} aria-labelledby="otd-title" ref={cardRef}>
    <header className="otd-head">
      <div><h2 id="otd-title">{copy.title}</h2><span className="otd-basis">{copy.basis(language === "kn" ? place.kn : place.en, name(variety.name), viaKrama)}</span></div>
      <span className="otd-date">{dayMonth(today, language)}</span>
    </header>
    {varieties.length > 1 && <VarietyTabs label={copy.variety} selected={variety.name} onSelect={(next) => { setSelectedVariety(next); setHover(null); }}
      items={varieties.map((item) => ({ name: item.name, label: name(item.name) }))} />}

    {failed ? <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={() => { void markets.refetch(); results.forEach((result) => void result?.refetch()); }} />
      : empty ? <p className="rate-empty">{copy.empty}</p>
      : wide ? <div className="otd-body"><div className="otd-side" ref={sideRef}>{readout}{yearList}</div><div className="otd-main">{chart}</div></div>
      : <>{readout}{chart}{ready && <details className="otd-years"><summary>{copy.years}</summary>{yearList}</details>}</>}
    <p className="otd-note">{copy.note}{viaKrama && <> {copy.kramaNote}</>}{oldGrades.length > 0 && <> {copy.grades(oldGrades.join(", "))}</>}</p>
  </section>;
}

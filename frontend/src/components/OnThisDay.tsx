import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { MONTH_NAMES_KN } from "../../../shared/dates";
import { DEFAULT_COMMODITY } from "../../../shared/commodities";
import { api } from "../services/api";
import { agmarknetVarietyName } from "../services/agmarknetVarieties";
import { defineCopy, type Language } from "../services/language";
import type { MarketPlace } from "../services/markets";
import { changeSince, chartDomain, monotonePath, pastYears, segments, yearFigure, type DayQuote, type YearFigure } from "../services/onThisDay";
import { ErrorState } from "./State";

/** useLayoutEffect in the browser (measure before paint), useEffect on the server, where layout effects never run. */
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const COPY = defineCopy({
  en: {
    title: "On this day in past years",
    basis: (market: string, variety: string) => `${market} APMC · ${variety} · modal price, AGMARKNET`,
    variety: "Variety",
    thisYear: "This year",
    latest: (day: string) => `Latest report · ${day}`,
    week: (reports: number) => `Week average · ${reports} reports`,
    near: (day: string) => `Reported ${day}`,
    none: "No report that week",
    compare: (year: number, amount: string, higher: boolean) => `This year ${higher ? "▲" : "▼"} ${amount} vs ${year}`,
    same: (year: number) => `This year is the same as ${year}`,
    peak: (year: number, price: string) => `${year} high ${price}`, trough: (year: number, price: string) => `${year} low ${price}`,
    chartAria: (variety: string) => `${variety} price on this date each year. Use the left and right arrow keys to move between years.`,
    years: "Every year's rate",
    empty: "No past-year rates for this variety at this APMC.",
    note: "Modal price per quintal. Where a year has no report on the day, the average of that week (3 days either side) is shown. Rates are only at the dots; the line between years is a guide for the eye. A past rate is not a sign of the next one.",
    grades: (grades: string) => `AGMARKNET's grade name in earlier years: ${grades}.`,
    loading: "Loading past years", failed: "Past years could not be loaded.", retry: "Try again",
  },
  kn: {
    title: "ಇದೇ ದಿನ, ಹಿಂದಿನ ವರ್ಷಗಳು",
    basis: (market: string, variety: string) => `${market} ಎಪಿಎಂಸಿ · ${variety} · ಮಾದರಿ ದರ, AGMARKNET`,
    variety: "ತಳಿ",
    thisYear: "ಈ ವರ್ಷ",
    latest: (day: string) => `ಇತ್ತೀಚಿನ ವರದಿ · ${day}`,
    week: (reports: number) => `ವಾರದ ಸರಾಸರಿ · ${reports} ವರದಿ`,
    near: (day: string) => `${day} ವರದಿ`,
    none: "ಆ ವಾರ ವರದಿ ಇಲ್ಲ",
    compare: (year: number, amount: string, higher: boolean) => `${year}ರ ದರಕ್ಕೆ ಹೋಲಿಸಿದರೆ ಈ ವರ್ಷ ${higher ? "▲" : "▼"} ${amount}`,
    same: (year: number) => `ಈ ವರ್ಷದ ದರ ${year}ರಷ್ಟೇ`,
    peak: (year: number, price: string) => `${year} ಗರಿಷ್ಠ ${price}`, trough: (year: number, price: string) => `${year} ಕನಿಷ್ಠ ${price}`,
    chartAria: (variety: string) => `ಪ್ರತಿ ವರ್ಷ ಇದೇ ದಿನದ ${variety} ದರ. ವರ್ಷ ಬದಲಿಸಲು ಎಡ-ಬಲ ಬಾಣದ ಕೀಲಿಗಳನ್ನು ಬಳಸಿ.`,
    years: "ವರ್ಷವಾರು ದರ",
    empty: "ಈ ಎಪಿಎಂಸಿಯಲ್ಲಿ ಈ ತಳಿಯ ಹಿಂದಿನ ವರ್ಷಗಳ ದರ ಸಿಗಲಿಲ್ಲ.",
    note: "ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ ಮಾದರಿ ದರ. ಆ ದಿನ ವರದಿ ಇಲ್ಲದ ವರ್ಷಕ್ಕೆ ಆ ವಾರದ (ಹಿಂದೆ-ಮುಂದೆ 3 ದಿನ) ಸರಾಸರಿ. ದರಗಳು ಚುಕ್ಕೆಗಳಲ್ಲಿ ಮಾತ್ರ; ವರ್ಷಗಳ ನಡುವಿನ ರೇಖೆ ನೋಡಲು ನೆರವು ಮಾತ್ರ. ಹಿಂದಿನ ದರ ಮುಂದಿನ ದರದ ಸೂಚನೆ ಅಲ್ಲ.",
    grades: (grades: string) => `ಹಿಂದಿನ ವರ್ಷಗಳಲ್ಲಿ AGMARKNET ದರ್ಜೆ ಹೆಸರು: ${grades}.`,
    loading: "ಹಿಂದಿನ ವರ್ಷಗಳ ದರ ಲೋಡ್ ಆಗುತ್ತಿದೆ", failed: "ಹಿಂದಿನ ವರ್ಷಗಳ ದರ ಲೋಡ್ ಆಗಲಿಲ್ಲ.", retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
  },
});

/** "4 ಡಿಸೆಂಬರ್" / "4 Dec". */
const dayMonth = (date: string, language: Language) => {
  const [, month, day] = date.split("-").map(Number);
  return `${day} ${(language === "kn" ? MONTH_NAMES_KN : MONTHS_EN)[month - 1]}`;
};
const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const signed = (percent: number) => `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${Math.abs(percent).toFixed(1)}%`;

/** One slot of the chart, oldest year first; the last is this year's latest report when there is one. */
type Slot = { year: number; price: number | null; figure?: YearFigure; now?: { date: string } };

function when(slot: Slot, language: Language) {
  const copy = COPY[language];
  if (slot.now) return copy.latest(`${dayMonth(slot.now.date, language)} ${slot.now.date.slice(0, 4)}`);
  const figure = slot.figure!;
  if (figure.kind === "day") return dayMonth(figure.target, language);
  if (figure.kind === "near") return copy.near(dayMonth(figure.date!, language));
  if (figure.kind === "week") return copy.week(figure.reports);
  return copy.none;
}

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The chart's pixel height for its width: 200 px on phones (readout and chart fit one screen), up to 300 px on desktops. */
const chartHeight = (width: number) => Math.round(Math.min(300, Math.max(200, width * 0.3)));

type Box = { left: number; top: number; right: number; bottom: number };
const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
/** Rough width of a label in px: Kannada glyphs run wider than Latin ones at the same size. */
const textWidth = (text: string, size = 12.5) => [...text].reduce((sum, char) => sum + (/[\u0C80-\u0CFF]/.test(char) ? 0.62 : /[0-9₹,]/.test(char) ? 0.6 : 0.55) * size, 0);

/**
 * Where the "this year" badge goes on its dashed beam: the first of left-above, left-below, right-above, right-below
 * that covers no point and no callout, else the one that covers the fewest, so it never hides a year's value.
 */
export function badgePlacement(beamY: number, width: number, badgeWidth: number, plot: { left: number; right: number }, obstacles: Box[]) {
  const height = 24, gap = 6;
  const candidates = [
    { left: 4, top: beamY - height - gap }, { left: 4, top: beamY + gap },
    { left: plot.right - 22 - badgeWidth, top: beamY - height - gap }, { left: plot.right - 22 - badgeWidth, top: beamY + gap },
  ].map((spot) => ({ ...spot, left: Math.max(4, Math.min(width - badgeWidth - 4, spot.left)) }));
  const score = (spot: { left: number; top: number }) => obstacles.filter((box) => overlaps(box, { left: spot.left - 4, top: spot.top - 4, right: spot.left + badgeWidth + 4, bottom: spot.top + height + 4 })).length;
  return candidates.reduce((best, spot) => score(spot) < score(best) ? spot : best, candidates[0]);
}
const PAD = { top: 34, bottom: 52, side: 22 };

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

/** The chart's own width in CSS pixels, so text and strokes are drawn at true size on every screen. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useBrowserLayoutEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Variety tabs with a pill that slides to the selected one (a plain filled tab until the pill has been measured). */
function VarietyTabs({ items, selected, onSelect, label }: { items: { name: string; label: string }[]; selected: string; onSelect: (name: string) => void; label: string }) {
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  useBrowserLayoutEffect(() => {
    const node = refs.current.get(selected);
    if (node) setPill({ left: node.offsetLeft, width: node.offsetWidth });
    node?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [selected, items.length]);
  return <div className={`otd-tabs${pill ? " has-pill" : ""}`} role="group" aria-label={label}>
    {pill && <span className="otd-tabs-pill" aria-hidden="true" style={{ transform: `translateX(${pill.left}px)`, width: pill.width }} />}
    {items.map((item) => <button type="button" key={item.name} ref={(node) => { if (node) refs.current.set(item.name, node); else refs.current.delete(item.name); }}
      aria-pressed={item.name === selected} onClick={() => onSelect(item.name)}>{item.label}</button>)}
  </div>;
}

/**
 * The town's APMC price on today's date in each of the last five years and this year's latest report, as a smooth line
 * through the years with a soft fill, a dashed beam at this year's price, high and low callouts, and a readout that
 * follows the cursor or finger from year to year (the latest past year against this year when idle). APMC only, one
 * market and one variety: cooperative history is not stored back that far, and sources are never combined.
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
  const [stageRef, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);

  const ready = !markets.isPending && results.every((result) => result?.data !== undefined);
  const updating = results.some((result) => result?.isPlaceholderData || result?.isFetching);
  const failed = markets.isError || results.some((result) => result?.isError && result.data === undefined);
  const drawnVariety = ready ? variety : undefined;
  const slots: Slot[] = useMemo(() => {
    if (!variety) return [];
    const past = years.map((year, index) => {
      const rows = results[index]?.data?.data;
      const figure = yearFigure(year, Array.isArray(rows) ? rows as DayQuote[] : [], variety.name, variety.grade);
      return { year: figure.year, price: figure.price, figure };
    }).reverse();
    const now = latest[variety.name];
    return now?.price != null && now.price > 0 ? [...past, { year: Number(now.date.slice(0, 4)), price: now.price, now: { date: now.date } }] : past;
    // results' data objects are stable per query; years follow today.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variety?.name, variety?.grade, today, latest, ...results.map((result) => result?.data)]);

  const height = chartHeight(width);
  const plot = { left: PAD.side, right: width - PAD.side, top: PAD.top, bottom: height - PAD.bottom };
  const domain = chartDomain(slots.map((slot) => slot.price));
  const x = (index: number) => slots.length < 2 ? (plot.left + plot.right) / 2 : plot.left + (plot.right - plot.left) * index / (slots.length - 1);
  const y = (price: number) => !domain ? plot.bottom : plot.bottom - (plot.bottom - plot.top) * (price - domain.low) / (domain.high - domain.low);
  const drawn = useMorph(slots.map((slot) => slot.price === null ? null : y(slot.price)), width);

  if (!place.apmc || !variety || (!marketId && !markets.isPending)) return null;

  const nowIndex = slots.findIndex((slot) => slot.now);
  const nowPrice = nowIndex >= 0 ? slots[nowIndex].price : null;
  const lastPast = slots.map((slot, index) => ({ slot, index })).filter(({ slot }) => !slot.now && slot.price !== null).at(-1)?.index ?? null;
  const known = slots.map((slot, index) => ({ slot, index })).filter(({ slot }) => slot.price !== null);
  const selected = hover !== null && slots[hover]?.price !== null ? hover : lastPast ?? (nowIndex >= 0 ? nowIndex : null);
  const pick = (target: number | null) => {
    if (target === null || !known.length) return;
    setHover(known.reduce((best, item) => Math.abs(item.index - target) < Math.abs(best.index - target) ? item : best).index);
  };
  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = (event.clientX - box.left - plot.left) / Math.max(1, plot.right - plot.left) * (slots.length - 1);
    pick(Math.round(position));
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
  const oldGrades = [...new Set(slots.map((slot) => slot.figure?.grade).filter((grade): grade is string => !!grade && grade !== variety.grade))];
  const name = (label: string) => agmarknetVarietyName(label, language);
  const anchor = (px: number) => px < width * 0.2 ? "start" : px > width * 0.8 ? "end" : "middle";
  // Callouts for the highest and lowest year, except the selected one: the readout already shows it.
  const callouts = [high && high.index !== selected && drawn[high.index] !== null ? { key: "high", index: high.index, text: copy.peak(high.slot.year, rupees(high.slot.price!)), y: drawn[high.index]! - 14 } : null,
    low && low.index !== high?.index && low.index !== selected && drawn[low.index] !== null ? { key: "low", index: low.index, text: copy.trough(low.slot.year, rupees(low.slot.price!)), y: drawn[low.index]! + 22 } : null]
    .filter((item): item is { key: string; index: number; text: string; y: number } => !!item);
  const calloutBox = (item: { index: number; text: string; y: number }): Box => {
    const w = textWidth(item.text), px = x(item.index), a = anchor(px);
    const left = a === "start" ? px : a === "end" ? px - w : px - w / 2;
    return { left, right: left + w, top: item.y - 13, bottom: item.y + 3 };
  };
  const badgeText = nowPrice !== null ? `${copy.thisYear} ${rupees(nowPrice)}` : "";
  const badge = nowPrice !== null && drawn[nowIndex] !== null ? badgePlacement(drawn[nowIndex]!, width, textWidth(badgeText) + 20, plot, [
    ...drawn.flatMap((value, index) => value === null ? [] : [{ left: x(index) - 9, right: x(index) + 9, top: value - 9, bottom: value + 9 }]),
    ...callouts.map(calloutBox),
  ]) : null;
  const empty = ready && known.length === 0;

  return <section className="rate-card otd" aria-labelledby="otd-title">
    <header className="otd-head">
      <div><h2 id="otd-title">{copy.title}</h2><span className="otd-basis">{copy.basis(language === "kn" ? place.kn : place.en, name(variety.name))}</span></div>
      <span className="otd-date">{dayMonth(today, language)}</span>
    </header>
    {varieties.length > 1 && <VarietyTabs label={copy.variety} selected={variety.name} onSelect={(next) => { setSelectedVariety(next); setHover(null); }}
      items={varieties.map((item) => ({ name: item.name, label: name(item.name) }))} />}

    {failed ? <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={() => { void markets.refetch(); results.forEach((result) => void result?.refetch()); }} />
      : empty ? <p className="rate-empty">{copy.empty}</p>
      : <>
        {/* The readout: the selected year (the latest past year when idle) against this year's latest report. */}
        <div className={`otd-inspector${ready ? "" : " is-loading"}`} aria-live="polite">
          {selectedSlot && selectedSlot.price !== null && ready ? <>
            <span className="otd-inspector-label">{selectedSlot.now ? copy.thisYear : selectedSlot.year} · {when(selectedSlot, language)}</span>
            <strong className="otd-inspector-price">{rupees(selectedSlot.price)}</strong>
            {/* The percentage is a chip that never wraps away from its amount. */}
            <span className="otd-inspector-change">{change ? (change.amount === 0 ? copy.same(selectedSlot.year)
              : <>{copy.compare(selectedSlot.year, rupees(Math.abs(change.amount)), change.amount > 0)} <span className="otd-percent">{signed(change.percent)}</span></>) : " "}</span>
          </> : <><span className="otd-inspector-label">{copy.loading}</span><strong className="otd-inspector-price otd-shimmer">&nbsp;</strong><span className="otd-inspector-change">&nbsp;</span></>}
        </div>

        <div className={`otd-stage${updating ? " is-updating" : ""}`} ref={stageRef} style={{ height }}>
          {ready && known.length > 0 && <svg className="otd-svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <defs>
              <linearGradient id="otd-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.26" /><stop offset="55%" stopColor="currentColor" stopOpacity="0.09" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
              <filter id="otd-glow" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="3" /></filter>
              <linearGradient id="otd-column" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0" /><stop offset="35%" stopColor="currentColor" stopOpacity="0.12" />
                <stop offset="80%" stopColor="currentColor" stopOpacity="0.12" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* Dot grid: faint points where four price rows meet each year's column, instead of ruled lines. */}
            <g className="otd-grid">{[0, 1, 2, 3].flatMap((row) => slots.map((_, index) =>
              <circle key={`${row}-${index}`} cx={x(index)} cy={plot.top + (plot.bottom - plot.top) * row / 3} r="1.1" />))}</g>
            {nowPrice !== null && <line className="otd-beam" x1={plot.left - 10} x2={plot.right + 10} y1={drawn[nowIndex]!} y2={drawn[nowIndex]!} />}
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
          {ready && badge && <span className="otd-badge" style={{ transform: `translate(${badge.left}px, ${badge.top}px)` }} aria-hidden="true">{badgeText}</span>}
          {ready && known.length > 0 && <div className="otd-scrub" tabIndex={0} role="slider" aria-label={copy.chartAria(name(drawnVariety?.name ?? variety.name))}
            aria-valuemin={slots[0].year} aria-valuemax={slots.at(-1)!.year} aria-valuenow={selectedSlot?.year}
            aria-valuetext={selectedSlot && selectedSlot.price !== null ? `${selectedSlot.now ? copy.thisYear : selectedSlot.year}: ${rupees(selectedSlot.price)}` : undefined}
            onPointerDown={scrub} onPointerMove={(event) => { if (event.pointerType === "mouse" || event.buttons) scrub(event); }}
            onPointerLeave={(event) => { if (event.pointerType === "mouse") setHover(null); }} onKeyDown={step} />}
        </div>

        {ready && <details className="otd-years">
          <summary>{copy.years}</summary>
          <table><tbody>{[...slots].reverse().map((slot) => <tr key={slot.year}>
            <th scope="row">{slot.now ? `${copy.thisYear} (${slot.year})` : slot.year}</th>
            <td>{slot.price !== null ? rupees(slot.price) : "—"}</td><td>{when(slot, language)}</td>
          </tr>)}</tbody></table>
        </details>}
      </>}
    <p className="otd-note">{copy.note}{oldGrades.length > 0 && <> {copy.grades(oldGrades.join(", "))}</>}</p>
  </section>;
}

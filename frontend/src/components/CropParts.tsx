/**
 * The parts every crop's price pages are built from (PepperPages, CardamomPages): the history chart with its period
 * switch, the yearly averages, the year's range, the bar of sections, the note of sources. One copy, so black pepper and
 * cardamom look and behave the same. Prices come in the crop's own unit; `format` writes them.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";
import { calendarDateToTime, DAY_MS, formatCalendarDate, formatPeriodKannada, MONTH_NAMES_EN_SHORT, MONTH_NAMES_KN } from "../../../shared/dates";
import { defineCopy, type Language } from "../services/language";
import { linkableUrl } from "../services/sourceLinks";
import { monthRange } from "../services/townHistory";
import { LazyLineChart } from "./LazyCharts";
import { usePhone } from "./usePhone";
import { useSlidingPill } from "./useSlidingPill";
import "../pepper.css";

const COPY = defineCopy({
  en: {
    jump: "On this page", history: "Price history", range: "Period", years: (n: number) => `${n} year${n === 1 ? "" : "s"}`, sinceYear: (year: string) => `Since ${year}`,
    yearRange: "Last 12 months", low: "Low", high: "High", yearAverage: "Average each year", soFar: "so far", source: "Source",
  },
  kn: {
    jump: "ಈ ಪುಟದಲ್ಲಿ", history: "ದರದ ಇತಿಹಾಸ", range: "ಅವಧಿ", years: (n: number) => `${n} ವರ್ಷ`, sinceYear: (year: string) => `${year} ರಿಂದ`,
    yearRange: "ಕಳೆದ 12 ತಿಂಗಳು", low: "ಕಡಿಮೆ", high: "ಹೆಚ್ಚು", yearAverage: "ವರ್ಷದ ಸರಾಸರಿ", soFar: "ಈವರೆಗೆ", source: "ಮೂಲ",
  },
});

export type Months = [month: string, price: number][];

export const dateText = (date: string, language: Language) => language === "kn" ? formatPeriodKannada(date) : formatCalendarDate(date);
/** For dates of the last few weeks, which need no year. */
export const shortDate = (date: string, language: Language) => `${Number(date.slice(8))} ${(language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN_SHORT)[Number(date.slice(5, 7)) - 1]}`;
export const monthText = (month: string, language: Language) => `${(language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN_SHORT)[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
export const ageDays = (date: string, today: string) => Math.round((calendarDateToTime(today) - calendarDateToTime(date)) / DAY_MS);
export const signedShare = (fraction: number) => { const percent = Math.round(fraction * 100); return percent === 0 ? "0%" : `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`; };

export async function readJson<T>(path: string): Promise<T | null> {
  const response = await fetch(path);
  // A missing file is answered with the app's own page, not JSON.
  if (!response.ok || !response.headers.get("content-type")?.includes("json")) return null;
  return response.json() as Promise<T>;
}

export function ChangeChip({ label, change, same }: { label: string; change: number | null; same: string }) {
  if (change === null) return null;
  const percent = Math.round(change * 100);
  return <div className="pepper-change"><span>{label}</span>
    <strong className={percent > 0 ? "hold-up" : percent < 0 ? "hold-down" : undefined}>{percent === 0 ? same : `${percent > 0 ? "↑" : "↓"} ${Math.abs(percent)}%`}</strong></div>;
}

/** Where the price sits between the lowest and highest month of the last twelve. */
export function YearRange({ months, price, format, language }: { months: Months; price: number; format: (price: number) => string; language: Language }) {
  const copy = COPY[language];
  const year = months.slice(-12).map(([, value]) => value);
  const low = Math.min(...year, price), high = Math.max(...year, price);
  if (year.length < 6 || high === low) return null;
  return <div className="pepper-range"><span>{copy.yearRange}</span>
    <div className="pepper-range-bar" aria-hidden="true"><i style={{ left: `${((price - low) / (high - low)) * 100}%` }} /></div>
    <div className="pepper-range-ends"><span>{copy.low} <strong>{format(low)}</strong></span><span>{copy.high} <strong>{format(high)}</strong></span></div></div>;
}

/** A longer line drawn in amber beside the brand's green; clear on both themes. */
export const SECOND_LINE = "#b98a3c";
export type HistoryLine = { name: string; months: Months; dashed?: boolean; color?: string };

/** Years a chart can show; 0 is the whole record. */
const PERIODS = [2, 5, 10, 0];

/** A monthly price chart with its period switch. `value` turns a stored price into the number the axis shows. */
export function HistoryPanel({ id, title, hint, description, series, value, language, note, unnamed }: {
  id: string; title?: string; hint: string; description: string; value: (price: number) => number; language: Language; series: HistoryLine[]; note?: { month: string; text: string };
  /** The lines are already named beside the chart, so it carries no legend of its own. */
  unnamed?: boolean;
}) {
  const copy = COPY[language];
  const phone = usePhone();
  const [years, setYears] = useState(5);
  const pill = useSlidingPill<HTMLDivElement>(`${years}|${language}|${series.length}`);
  const ends = series.flatMap((line) => line.months.length ? [line.months[0][0], line.months.at(-1)![0]] : []).sort();
  if (!ends.length) return null;
  const first = ends[0], last = ends.at(-1)!;
  // A period longer than the record would draw the same line again, so it is not offered.
  const span = monthRange(first, last).length, ranges = PERIODS.filter((item) => !item || item * 12 < span);
  const from = years ? `${Number(last.slice(0, 4)) - years}${last.slice(4)}` : first;
  // Every month in the span, so a month without enough reports is a gap in the line, not skipped over.
  const months = monthRange(from < first ? first : from, last);
  const marked = note ? months.indexOf(note.month) : -1;
  return <div className="pepper-board-chart">
    <header><div><h2 id={id}>{title ?? copy.history}</h2><span>{hint}</span></div>
      {ranges.length > 1 && <div ref={pill} className="fx-segmented" role="group" aria-label={copy.range}>{ranges.map((item) => <button key={item} type="button" aria-pressed={(ranges.includes(years) ? years : 0) === item} onClick={() => setYears(item)}>{item ? copy.years(item) : copy.sinceYear(first.slice(0, 4))}</button>)}</div>}</header>
    <LazyLineChart categories={months.map((month) => monthText(month, language))} height={phone ? 190 : 290} description={description} mark={marked >= 0 ? marked : undefined} unnamed={unnamed}
      series={series.map((line) => { const prices = new Map(line.months); return { name: line.name, dashed: line.dashed, color: line.color, values: months.map((month) => { const price = prices.get(month); return price === undefined ? null : Math.round(value(price)); }) }; })} />
    {note && <p>{marked >= 0 && <i aria-hidden="true" />}{note.text}</p>}
  </div>;
}

/** Bars down the card on a computer, a row that scrolls sideways on a phone (pepper.css). */
export function BarList({ id, title, caption, rows }: { id: string; title: string; caption: string; rows: { key: string; label: string; share: number; value: string; current?: boolean }[] }) {
  return <section className="rate-card pepper-year-card" aria-labelledby={id}>
    <header><div><h2 id={id}>{title}</h2><p className="rate-caption">{caption}</p></div></header>
    <ol className="town-history-years">{rows.map((row) => <li key={row.key} className={row.current ? "is-current" : undefined} style={{ "--share": row.share } as CSSProperties}><span>{row.label}</span><strong>{row.value}</strong></li>)}</ol>
  </section>;
}

export function YearAverages({ id, months, caption, format, language, today }: { id: string; months: Months; caption: string; format: (price: number) => string; language: Language; today: string }) {
  const copy = COPY[language];
  const byYear = new Map<string, number[]>();
  for (const [month, price] of months) byYear.set(month.slice(0, 4), [...(byYear.get(month.slice(0, 4)) ?? []), price]);
  const averages = [...byYear].reverse().map(([year, values]) => [year, values.reduce((sum, value) => sum + value, 0) / values.length] as const);
  const top = Math.max(...averages.map(([, average]) => average));
  return <BarList id={id} title={copy.yearAverage} caption={caption}
    rows={averages.map(([year, average]) => ({ key: year, label: `${year}${year === today.slice(0, 4) ? ` · ${copy.soFar}` : ""}`, share: average / top, value: format(average) }))} />;
}

export const sectionId = (section: string) => `pepper-at-${section}`;

/** Phones and tablets: the price stays in view with a way to each part of the page, instead of a long scroll back. */
export function SectionBar({ sections, language }: { sections: { key: string; label: string }[]; language: Language }) {
  const [current, setCurrent] = useState(sections[0].key);
  const key = sections.map((section) => section.key).join();
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const [top] = key.split(",");
    // The part crossing a line a third of the way down the screen is the one being read.
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id.slice(sectionId("").length));
      // Above the first part (a short screen, or a jump to the top) nothing crosses the line, and the price is what shows.
      if (!entries.some((entry) => entry.isIntersecting) && (document.getElementById(sectionId(top))?.getBoundingClientRect().top ?? 0) > 0) setCurrent(top);
    }, { rootMargin: "-33% 0px -66% 0px" });
    key.split(",").forEach((section) => { const element = document.getElementById(sectionId(section)); if (element) observer.observe(element); });
    return () => observer.disconnect();
  }, [key]);
  return <nav className="pepper-jump" aria-label={COPY[language].jump} data-nosnippet="">{sections.map((section) => <a key={section.key} href={`#${sectionId(section.key)}`} aria-current={current === section.key ? "true" : undefined}
    onClick={(event) => {
      event.preventDefault();
      document.getElementById(sectionId(section.key))?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }}>{section.label}</a>)}</nav>;
}

/** Opens on the part of the page an address names (#pepper-at-check), which exists only once the prices have loaded. */
export function useSectionHash(ready: boolean) {
  const { hash } = useLocation();
  const done = useRef("");
  useEffect(() => {
    const target = ready && hash !== done.current && hash.startsWith(`#${sectionId("")}`) ? document.getElementById(hash.slice(1)) : null;
    if (!target) return;
    done.current = hash;
    const align = () => target.scrollIntoView();
    align();
    if (typeof ResizeObserver === "undefined") return;
    // The charts above load after the text and push it down, so it is kept in place until they have, or the reader scrolls.
    const observer = new ResizeObserver(align);
    observer.observe(document.body);
    const events = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const stop = () => { observer.disconnect(); events.forEach((name) => window.removeEventListener(name, stop)); };
    events.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    const timer = window.setTimeout(stop, 4000);
    return () => { window.clearTimeout(timer); stop(); };
  }, [ready, hash]);
}

export function Sources({ items, language }: { items: readonly { label: string; url: string }[]; language: Language }) {
  return <p className="panel-note">{COPY[language].source}: {items.map((source, index) => <span key={source.url}>{index ? ", " : ""}
    {linkableUrl(source.url) ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a> : source.label}</span>)}</p>;
}

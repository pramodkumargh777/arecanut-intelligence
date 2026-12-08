/**
 * "On this day in past years" for a town's APMC: the same calendar date in each of the last few years, for one
 * variety at one market, from the AGMARKNET daily history (stored from 2014), or, for a year AGMARKNET has no report
 * that week, KRAMA's report of the same APMC (labelled). Plain functions, so they are tested without the page.
 *
 * Rules (data governance, doc 03): one market, one variety, one source per year (the APMC's modal price), never combined
 * with a cooperative rate. A missing value is never estimated from other markets or years.
 */
import { calendarDateToTime, DAY_MS } from "../../../shared/dates";
import { KRAMA_SOURCE, type ArrivalDayRow } from "./apmcRates";

/** Years shown before this one. */
export const PAST_YEARS = 5;
/** When the exact date has no report, reports this many days either side of it (a 7-day week) are used. */
export const WEEK_HALF_DAYS = 3;

export type DayQuote = { reporting_date: string; variety_name: string; grade?: string | null; modal_price: number | null };

/**
 * One past year's figure.
 * - `day`: the exact date was reported.
 * - `near`: the exact date was not, and exactly one report fell in the week around it; that report, with its own date.
 * - `week`: two or more reports fell in the week; their average, with how many and the week's dates.
 * - `none`: nothing usable in the week.
 */
export type YearFigure = {
  year: number; target: string; kind: "day" | "near" | "week" | "none";
  price: number | null; date?: string; reports: number; from: string; to: string; grade?: string | null;
  /** Set when the figure is KRAMA's report of the same APMC, because AGMARKNET has none that week. */
  via?: "krama";
};

const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The same month and day in `year`; 29 February falls back to 28 February in a year without it. */
export function sameDayIn(year: number, today: string) {
  const [, month, day] = today.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

/** The 7-day window centred on a date. */
export function weekAround(date: string) {
  const time = calendarDateToTime(date);
  return { from: iso(time - WEEK_HALF_DAYS * DAY_MS), to: iso(time + WEEK_HALF_DAYS * DAY_MS) };
}

/** The past years to show, newest first, each with its target date and week. */
export function pastYears(today: string, years = PAST_YEARS) {
  const current = Number(today.slice(0, 4));
  return Array.from({ length: years }, (_, index) => {
    const year = current - 1 - index;
    const target = sameDayIn(year, today);
    return { year, target, ...weekAround(target) };
  });
}

/**
 * The variety's price for each reported date in the rows. AGMARKNET's grade label for a market changes over the years
 * ("FAQ" in 2021, "Local" in 2025 at Sagar), so rows match on variety alone. Where one date has more than one grade of
 * the variety, the grade shown today is used; if none of them is that grade, the date is left out rather than guessed.
 */
export function pricesByDate(rows: DayQuote[], variety: string, grade?: string | null) {
  const byDate = new Map<string, DayQuote[]>();
  for (const row of rows) {
    if (row.variety_name !== variety || row.modal_price === null || !(row.modal_price > 0)) continue;
    byDate.set(row.reporting_date, [...(byDate.get(row.reporting_date) ?? []), row]);
  }
  const prices = new Map<string, { price: number; grade?: string | null }>();
  for (const [date, list] of byDate) {
    const grades = new Set(list.map((row) => row.grade ?? ""));
    const row = grades.size === 1 ? list[0] : list.find((item) => (item.grade ?? "") === (grade ?? ""));
    if (row) prices.set(date, { price: row.modal_price!, grade: row.grade });
  }
  return prices;
}

/** One year's figure from that year's rows (any dates; only the week around the target is used). */
export function yearFigure(year: { year: number; target: string; from: string; to: string }, rows: DayQuote[], variety: string, grade?: string | null): YearFigure {
  const prices = pricesByDate(rows, variety, grade);
  const base = { year: year.year, target: year.target, from: year.from, to: year.to };
  const exact = prices.get(year.target);
  if (exact) return { ...base, kind: "day", price: exact.price, date: year.target, reports: 1, grade: exact.grade };
  const week = [...prices].filter(([date]) => date >= year.from && date <= year.to).sort(([a], [b]) => a.localeCompare(b));
  if (!week.length) return { ...base, kind: "none", price: null, reports: 0 };
  if (week.length === 1) return { ...base, kind: "near", price: week[0][1].price, date: week[0][0], reports: 1, grade: week[0][1].grade };
  const average = Math.round(week.reduce((sum, [, item]) => sum + item.price, 0) / week.length);
  const grades = new Set(week.map(([, item]) => item.grade ?? ""));
  return { ...base, kind: "week", price: average, reports: week.length, grade: grades.size === 1 ? week[0][1].grade : undefined };
}

/** KRAMA's day rows for one APMC (GET /supply/arrival-days) as day quotes: the APMC's own modal price, per variety. */
export function kramaQuotes(rows: ArrivalDayRow[], market: string): DayQuote[] {
  return rows.filter((row) => row.market === market && row.source_key === KRAMA_SOURCE && row.price_unit === "INR/quintal" && (row.modal_price ?? 0) > 0)
    .map((row) => ({ reporting_date: row.observation_date, variety_name: row.variety, grade: row.grade, modal_price: row.modal_price }));
}

/**
 * A past year's figure: AGMARKNET's, or, when AGMARKNET has no report of the variety that week, KRAMA's report of the
 * same APMC for the same week, marked as KRAMA's. AGMARKNET's feed carries only about half of KRAMA's market days in
 * 2025, which KRAMA, the state's own APMC reports, still has. The two are never mixed within a year.
 */
export function pastYearFigure(year: { year: number; target: string; from: string; to: string }, agmarknet: DayQuote[], krama: DayQuote[] | undefined,
  variety: string, grade?: string | null): YearFigure {
  const figure = yearFigure(year, agmarknet, variety, grade);
  if (figure.kind !== "none" || !krama?.length) return figure;
  const fallback = yearFigure(year, krama, variety, grade);
  return fallback.kind === "none" ? figure : { ...fallback, via: "krama" };
}

/* ---------- Chart geometry: plain functions, so the curve and scale are tested without a browser ---------- */

export type ChartPoint = { x: number; y: number };

/**
 * A smooth curve through the points that never overshoots them (monotone cubic, Fritsch–Carlson, as d3's monotoneX):
 * between two years it bends but stays within their two values, so the line suggests no price that was not reported
 * at either end. Points must be in increasing x.
 */
export function monotonePath(points: ChartPoint[]) {
  const n = points.length;
  if (!n) return "";
  const f = (value: number) => Math.round(value * 100) / 100;
  if (n === 1) return `M${f(points[0].x)},${f(points[0].y)}`;
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i += 1) slopes.push((points[i + 1].y - points[i].y) / (points[i + 1].x - points[i].x));
  const tangents = points.map((_, i) => i === 0 ? slopes[0] : i === n - 1 ? slopes[n - 2]
    : slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2);
  for (let i = 0; i < n - 1; i += 1) {
    if (slopes[i] === 0) { tangents[i] = 0; tangents[i + 1] = 0; continue; }
    const a = tangents[i] / slopes[i], b = tangents[i + 1] / slopes[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); tangents[i] = t * a * slopes[i]; tangents[i + 1] = t * b * slopes[i]; }
  }
  let d = `M${f(points[0].x)},${f(points[0].y)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p = points[i], q = points[i + 1], third = (q.x - p.x) / 3;
    d += `C${f(p.x + third)},${f(p.y + tangents[i] * third)},${f(q.x - third)},${f(q.y - tangents[i + 1] * third)},${f(q.x)},${f(q.y)}`;
  }
  return d;
}

/** Runs of consecutive slots that have a value: a missing year breaks the line instead of being bridged. */
export function segments<T>(values: (T | null)[]) {
  const runs: { start: number; values: T[] }[] = [];
  values.forEach((value, index) => {
    if (value === null) return;
    const last = runs.at(-1);
    if (last && last.start + last.values.length === index) last.values.push(value);
    else runs.push({ start: index, values: [value] });
  });
  return runs;
}

/** The price range a chart spans, padded so the highest and lowest points do not touch its edges. */
export function chartDomain(values: (number | null)[]) {
  const known = values.filter((value): value is number => value !== null);
  if (!known.length) return null;
  const low = Math.min(...known), high = Math.max(...known);
  const pad = high === low ? Math.max(high * 0.05, 1) : (high - low) * 0.12;
  return { low: low - pad, high: high + pad };
}

/**
 * This year against a past year: how much higher or lower this year's price is, and by what share of the past one.
 * Null when either is missing.
 */
export function changeSince(past: number | null, now: number | null) {
  if (past === null || now === null || past <= 0) return null;
  const amount = Math.round(now - past);
  return { amount, percent: Math.round((now - past) / past * 1000) / 10 };
}

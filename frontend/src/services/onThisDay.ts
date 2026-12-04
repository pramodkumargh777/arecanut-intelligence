/**
 * "On this day in past years" for a town's APMC: the same calendar date in each of the last few years, for one
 * variety at one market, from the AGMARKNET daily history (stored from 2014). Plain functions, so they are tested
 * without the page.
 *
 * Rules (data governance, doc 03): one market, one variety, one source (APMC modal price), never combined with a
 * cooperative rate. A missing value is never estimated from other markets or years.
 */
import { calendarDateToTime, DAY_MS } from "../../../shared/dates";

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

/**
 * Bar lengths (0–1) from ₹0, as a share of the highest figure (this year's included, so its marker fits the same scale).
 * From zero, so a bar's length is honest: an early version started bars at the lowest year, which drew ₹43,263 as a dot
 * beside ₹58,570. The full-width track keeps year-to-year differences visible.
 */
export function barLengths(prices: (number | null)[], reference: number | null = null) {
  const high = Math.max(0, reference ?? 0, ...prices.filter((value): value is number => value !== null));
  return { bars: prices.map((value) => value === null || high <= 0 ? 0 : value / high), marker: reference === null || high <= 0 ? null : reference / high };
}

/** A past year's figure against this year's: positive when the past year was higher. Null when either is missing. */
export const differenceFrom = (past: number | null, now: number | null) => past === null || now === null ? null : past - now;

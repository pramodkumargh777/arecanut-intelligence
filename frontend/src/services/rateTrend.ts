/**
 * The small charts beside a rate (components/RateInsight.tsx) and the year-on-year comparison (components/ThenNow.tsx):
 * plain functions, so the site build and the app agree and both can be tested without a page.
 */
import { calendarDateToTime, DAY_MS } from "../../../shared/dates";
import { median, TOWN_HISTORY_DIR, type DailyPrices } from "./townHistory";
import type { Point } from "./curve";

export type DatedValue = { date: string; price: number };

export const TREND_DAYS = 30;
/** Fewer reports than this, or all within a week, are dots on a date line and not a trend, so no line is drawn. */
const MIN_REPORTS = 4;
const MIN_SPAN_DAYS = 7;
/** A report this far from the month's middle price is another quality or a wrong entry, not a move: some APMCs report
 * pepper at ₹350 one day and ₹700 the next. A line through both would show a price doubling that never happened. */
const MIXED = 0.3;

/** One price per day over the 30 days to the newest report, oldest first; null with too few to call a trend, or too mixed. */
export function trendOf(rows: { date: string; price: number | null }[]): DatedValue[] | null {
  const byDate = new Map<string, number>();
  for (const { date, price } of rows) if (price !== null && price > 0) byDate.set(date, price);
  const dates = [...byDate.keys()].sort(), last = dates.at(-1);
  if (!last) return null;
  const day = (date: string) => calendarDateToTime(date) / DAY_MS;
  const recent = dates.filter((date) => day(last) - day(date) <= TREND_DAYS);
  if (recent.length < MIN_REPORTS || day(last) - day(recent[0]) < MIN_SPAN_DAYS) return null;
  const middle = median(recent.map((date) => byDate.get(date)!));
  if (recent.some((date) => Math.abs(byDate.get(date)! / middle - 1) > MIXED)) return null;
  return recent.map((date) => ({ date, price: byDate.get(date)! }));
}

export const TREND_BOX = { width: 100, height: 30 };
/** The least the line's height stands for, as a share of the price: a ₹50 wobble must not look like a crash. */
const MIN_SPREAD = 0.03;

/** Where each report falls in the box: across by its date, up by its price. The last report is at the right edge. */
export function trendShape(trend: DatedValue[]): Point[] {
  const { width, height } = TREND_BOX, inset = 3;
  const last = calendarDateToTime(trend.at(-1)!.date) / DAY_MS, prices = trend.map((item) => item.price);
  const low = Math.min(...prices), high = Math.max(...prices), middle = (low + high) / 2, spread = Math.max(high - low, middle * MIN_SPREAD);
  return trend.map(({ date, price }) => ({ x: (1 - (last - calendarDateToTime(date) / DAY_MS) / TREND_DAYS) * width,
    y: inset + (0.5 - (price - middle) / spread) * (height - inset * 2) }));
}

/** Each town's middle price in one month and in the same month a year before. */
export type ThenNowData = { month: string; towns: [slug: string, then: number, now: number][] };
/** Reports a town needs in both months, so one odd sale is not called its price. */
const MONTH_REPORTS = 3;
/** Towns a month needs to be worth comparing; until a new month has them, the month before is shown. */
const MIN_TOWNS = 4;

const yearBefore = (month: string) => `${Number(month.slice(0, 4)) - 1}${month.slice(4)}`;

/** Towns the arecanut comparison leads with, in this order. The month shown is one that has as many of `must` as possible. */
export const LEAD_TOWNS = { must: ["sirsi", "channagiri", "shivamogga", "thirthahalli"], wanted: ["davanagere"] };
/** From this share of a month's reports far from its middle price, the month mixes qualities and its middle means little. */
const MIXED_SHARE = 0.25;
const isMixed = (prices: number[]) => { const middle = median(prices); return prices.filter((price) => Math.abs(price / middle - 1) > MIXED).length / prices.length >= MIXED_SHARE; };

/**
 * This year beside last year for the newest month (of the last three) with enough towns, preferring one that has the
 * `must` towns; those lead, then `wanted`, then the rest dearest first. A town is left out when a month mixes qualities,
 * or when its move is far from the other towns' move: Davanagere's Rashi went from ₹57,000 to ₹25,000 in a year when
 * every other town fell by a fifth, because a lower quality was reported under the same name.
 */
export function thenAndNow(towns: { slug: string; months: Map<string, number[]> }[], { must, wanted }: { must: string[]; wanted: string[] } = { must: [], wanted: [] }): ThenNowData | null {
  const months = [...new Set(towns.flatMap((town) => [...town.months.keys()]))].sort().reverse().slice(0, 3);
  let best: ThenNowData | null = null, most = -1;
  for (const month of months) {
    const all = towns.flatMap(({ slug, months: own }): ThenNowData["towns"] => {
      const then = own.get(yearBefore(month)) ?? [], now = own.get(month) ?? [];
      return then.length >= MONTH_REPORTS && now.length >= MONTH_REPORTS && !isMixed(then) && !isMixed(now) ? [[slug, median(then), median(now)]] : [];
    });
    if (all.length < MIN_TOWNS) continue;
    const usual = median(all.map(([, then, now]) => now / then));
    const rows = all.filter(([, then, now]) => Math.abs(now / then / usual - 1) <= MIXED);
    const found = rows.filter(([slug]) => must.includes(slug)).length;
    if (rows.length >= MIN_TOWNS && found > most) { best = { month, towns: rows }; most = found; }
  }
  const lead = [...must, ...wanted], rank = (slug: string) => lead.includes(slug) ? lead.indexOf(slug) : lead.length;
  return best && { ...best, towns: [...best.towns].sort((a, b) => rank(a[0]) - rank(b[0]) || b[2] - a[2]) };
}

/** The same for every arecanut grade, from each town's APMC reports. `matches` says which APMC labels are which grade. */
export function thenAndNowByVariety(towns: { slug: string; prices: DailyPrices }[], varieties: string[], matches: (variety: string, label: string) => boolean): Record<string, ThenNowData> {
  return Object.fromEntries(varieties.flatMap((variety) => {
    const data = thenAndNow(towns.flatMap(({ slug, prices }) => {
      const label = [...prices.keys()].find((name) => matches(variety, name));
      return label ? [{ slug, months: prices.get(label)! }] : [];
    }), LEAD_TOWNS);
    return data ? [[variety, data] as const] : [];
  }));
}

/** An APMC's own reports of one variety and grade. */
export const apmcTrend = <T extends { market_name: string; variety_name: string; grade?: string | null; reporting_date: string; modal_price: number | null }>(row: T, history: T[]) =>
  trendOf(history.filter((other) => other.market_name === row.market_name && other.variety_name === row.variety_name && (other.grade ?? "") === (row.grade ?? "")).map((other) => ({ date: other.reporting_date, price: other.modal_price })));

export const THEN_NOW_FILE = `${TOWN_HISTORY_DIR}/then-now.json`;
/** Every arecanut grade's comparison, by catalogue key; null where the build has not written it. */
export async function readThenNow(): Promise<Record<string, ThenNowData> | null> {
  const response = await fetch(THEN_NOW_FILE);
  // A missing file is answered with the app's own page, not JSON.
  if (!response.ok || !response.headers.get("content-type")?.includes("json")) return null;
  return response.json() as Promise<Record<string, ThenNowData>>;
}

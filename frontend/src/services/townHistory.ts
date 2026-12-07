/**
 * A town APMC's prices over the years: monthly and yearly medians of the daily modal price for its main varieties.
 * Built at each site build from the committed AGMARKNET daily archive (2014 onward) plus the months after it, and
 * written to one small file per town, so the town page shows twelve years without reading the database.
 */
export type TownHistoryVariety = { name: string; months: [month: string, median: number][]; years: [year: number, median: number][] };
export type TownHistory = { market: string; from: string; to: string; varieties: TownHistoryVariety[] };

export const TOWN_HISTORY_DIR = "/market-history";
export const townHistoryFile = (slug: string) => `${TOWN_HISTORY_DIR}/${slug}.json`;

/** Raw daily modal prices: variety → month (YYYY-MM) → every report's modal price that month. */
export type DailyPrices = Map<string, Map<string, number[]>>;

/** Varieties a town's history shows: the ones reported most over the last three years. */
export const HISTORY_VARIETIES = 3;
/** A variety needs this many months of reports to be worth a line. */
const MIN_MONTHS = 6;

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b), half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : Math.round((sorted[half - 1] + sorted[half]) / 2);
}

/** Adds one report to the raw prices, ignoring anything that is not a positive price. */
export function addPrice(prices: DailyPrices, variety: string, month: string, modal: number) {
  if (!(modal > 0)) return;
  const months = prices.get(variety) ?? new Map<string, number[]>();
  months.set(month, [...(months.get(month) ?? []), modal]);
  prices.set(variety, months);
}

/**
 * The history a town page shows, or null with too little to chart. Varieties are ranked by reports over the three years
 * before the newest month (so a label the APMC stopped using years ago does not lead), then by reports overall.
 */
export function buildTownHistory(market: string, prices: DailyPrices): TownHistory | null {
  const allMonths = [...prices.values()].flatMap((months) => [...months.keys()]);
  if (!allMonths.length) return null;
  const newest = allMonths.reduce((a, b) => (b > a ? b : a));
  const recentFrom = `${Number(newest.slice(0, 4)) - 3}${newest.slice(4)}`;
  const count = (months: Map<string, number[]>, from = "") => [...months].reduce((sum, [month, values]) => sum + (month >= from ? values.length : 0), 0);
  const ranked = [...prices]
    .filter(([, months]) => months.size >= MIN_MONTHS)
    .sort((a, b) => count(b[1], recentFrom) - count(a[1], recentFrom) || count(b[1]) - count(a[1]) || a[0].localeCompare(b[0]))
    .slice(0, HISTORY_VARIETIES);
  if (!ranked.length) return null;
  const varieties = ranked.map(([name, months]): TownHistoryVariety => {
    const sorted = [...months].sort(([a], [b]) => a.localeCompare(b));
    const years = new Map<number, number[]>();
    for (const [month, values] of sorted) years.set(Number(month.slice(0, 4)), [...(years.get(Number(month.slice(0, 4))) ?? []), ...values]);
    return { name, months: sorted.map(([month, values]) => [month, median(values)]), years: [...years].map(([year, values]) => [year, median(values)]) };
  });
  const shown = varieties.flatMap((variety) => variety.months.map(([month]) => month));
  return { market, from: shown.reduce((a, b) => (b < a ? b : a)), to: shown.reduce((a, b) => (b > a ? b : a)), varieties };
}

/** Every month from `from` to `to` (YYYY-MM), so a chart's gaps show as gaps rather than being closed up. */
export function monthRange(from: string, to: string) {
  const months: string[] = [];
  let [year, month] = from.split("-").map(Number);
  const [lastYear, lastMonth] = to.split("-").map(Number);
  while (year < lastYear || (year === lastYear && month <= lastMonth)) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
  return months;
}

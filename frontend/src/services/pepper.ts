/**
 * Black pepper prices (docs/BLACK_PEPPER.md): the reference price, how far each APMC's report sits from it, and the
 * arithmetic behind the page's calculators. Pure functions and plain data, so the site build (pepper-build.ts) and the
 * app compute the same numbers from the same rows.
 *
 * Why a reference price: about a dozen Karnataka APMCs often report pepper near ₹35,000 a quintal on days when Sirsi and
 * Sagara report about ₹70,000. AGMARKNET does not say why. Averaging every report gives a price nobody is paid, so the
 * page leads with the median of four APMCs that agree with one another and with Kerala, and measures the rest against it.
 */
import { calendarDateToTime, DAY_MS } from "../../../shared/dates";
import { MAX_CHANGE_GAP_DAYS, priceChange, type PriceChange } from "../../../shared/price-change";
import { MARKET_PLACES } from "./markets";
import { placeSpellings } from "./places";
import { thenAndNow, trendOf, type DatedValue, type ThenNowData } from "./rateTrend";
import { median } from "./townHistory";

export const PEPPER_PATH = "/black-pepper";
export const PEPPER_GUIDE_PATH = "/guide/black-pepper";
export const PEPPER_FILE = "/black-pepper-data/latest.json";
export const PEPPER_COMMODITY_CODE = "black_pepper";
export const pepperTownPath = (slug: string) => `${PEPPER_PATH}/${slug}`;
export const pepperTownFile = (slug: string) => `/black-pepper-data/${slug}.json`;

/**
 * The APMCs behind the reference price. Since 2014 each one's yearly median has been within 7% of the group's (within 2%
 * since 2022), and the group's median within 5% of Kerala's official APMC median every year from 2018.
 */
export const REFERENCE_MARKETS = ["Sirsi APMC", "Siddapur APMC", "Yellapur APMC", "Sagar APMC"] as const;
/** A reference APMC's report counts for this many days, and at least two must have reported. */
export const REFERENCE_WINDOW_DAYS = 14;
export const MIN_REFERENCE_MARKETS = 2;
/** A report within 20% of the reference is "in line"; outside that it is marked, never hidden. */
export const IN_LINE = { low: 0.8, high: 1.2 } as const;
/** APMC reports older than this are left off the page. */
export const PEPPER_RECENT_DAYS = 30;

export type PepperRow = { date: string; market: string; variety: string; grade: string; minimum: number; modal: number; maximum: number };
/** A row as the data file stores it: date, market, variety, grade, minimum, modal, maximum. */
export type PepperTuple = [string, string, string, string, number, number, number];
/** How an APMC's reports over the last 12 months compared with the reference price on the same days. */
export type PepperRecord = { reports: number; in_line: number; typical_gap: number };
export type PepperHub = { months: [month: string, price: number][]; rows: PepperTuple[]; records: Record<string, PepperRecord>; coop?: CoopPepperRate[]; yearly?: ThenNowData | null };
export type PepperTownData = { market: string; months: [month: string, price: number][]; years: [year: number, price: number, reference: number | null][]; record: PepperRecord | null };

export const toTuple = (row: PepperRow): PepperTuple => [row.date, row.market, row.variety, row.grade, row.minimum, row.modal, row.maximum];
export const fromTuple = ([date, market, variety, grade, minimum, modal, maximum]: PepperTuple): PepperRow => ({ date, market, variety, grade, minimum, modal, maximum });

const shiftDays = (date: string, days: number) => new Date(calendarDateToTime(date) + days * DAY_MS).toISOString().slice(0, 10);
const isReference = (market: string) => (REFERENCE_MARKETS as readonly string[]).includes(market);

/** Two sets of rows as one: a market, date, variety and grade is kept once, from `newer` where both have it. */
export function mergeRows(older: PepperRow[], newer: PepperRow[]): PepperRow[] {
  const key = (row: PepperRow) => `${row.date}|${row.market}|${row.variety}|${row.grade}`;
  return [...new Map([...older, ...newer].map((row) => [key(row), row])).values()];
}

export type ReferenceQuote = { market: string; date: string; minimum: number; modal: number; maximum: number };
export type Reference = { price: number; newest: string; quotes: ReferenceQuote[] };

/** The reference price on a date: the median of each reference APMC's latest report in the two weeks up to it. */
export function referenceOn(rows: PepperRow[], date: string): Reference | null {
  const since = shiftDays(date, -(REFERENCE_WINDOW_DAYS - 1));
  const quotes = REFERENCE_MARKETS.flatMap((market): ReferenceQuote[] => {
    const own = rows.filter((row) => row.market === market && row.date <= date && row.date >= since);
    if (!own.length) return [];
    const latest = own.reduce((a, b) => (b.date > a.date ? b : a)).date;
    const day = own.filter((row) => row.date === latest);
    return [{ market, date: latest, modal: median(day.map((row) => row.modal)),
      minimum: Math.min(...day.map((row) => row.minimum)), maximum: Math.max(...day.map((row) => row.maximum)) }];
  });
  if (quotes.length < MIN_REFERENCE_MARKETS) return null;
  return { price: median(quotes.map((quote) => quote.modal)), newest: quotes.map((quote) => quote.date).sort().at(-1)!, quotes };
}

/** Change in the reference price since `days` before `date`, as a fraction; null when either side has no reference. */
export function referenceChange(rows: PepperRow[], date: string, days: number): number | null {
  const now = referenceOn(rows, date), then = referenceOn(rows, shiftDays(date, -days));
  return now && then ? now.price / then.price - 1 : null;
}

export type QuoteStanding = "in_line" | "below" | "above";
export const standing = (price: number, reference: number): QuoteStanding =>
  price < reference * IN_LINE.low ? "below" : price > reference * IN_LINE.high ? "above" : "in_line";

export type LatestQuote = PepperRow & { gap: number | null; standing: QuoteStanding | null };

/**
 * Every APMC's latest report day in the last 30 days, dearest first. A market that reported two labels that day keeps
 * two lines (Koppa: ₹73,701 and ₹30,000), since a mean of them would be a price nobody was paid. Each is measured
 * against the reference on its own date.
 */
export function latestQuotes(rows: PepperRow[], today: string): LatestQuote[] {
  const since = shiftDays(today, -(PEPPER_RECENT_DAYS - 1));
  const recent = rows.filter((row) => row.date >= since && row.date <= today);
  const newest = new Map<string, string>();
  for (const row of recent) if (row.date > (newest.get(row.market) ?? "")) newest.set(row.market, row.date);
  return recent.filter((row) => row.date === newest.get(row.market)).map((row) => {
    const reference = referenceOn(rows, row.date);
    return { ...row, gap: reference ? row.modal / reference.price - 1 : null, standing: reference ? standing(row.modal, reference.price) : null };
  }).sort((a, b) => b.modal - a.modal || a.market.localeCompare(b.market));
}

/** Median across the reference APMCs of each one's median report that month; a month with fewer than two is left out. */
export function referenceMonths(rows: PepperRow[]): [string, number][] {
  const months = new Map<string, Map<string, number[]>>();
  for (const row of rows) {
    if (!isReference(row.market)) continue;
    const month = row.date.slice(0, 7);
    if (!months.has(month)) months.set(month, new Map());
    const markets = months.get(month)!;
    markets.set(row.market, [...(markets.get(row.market) ?? []), row.modal]);
  }
  return [...months].filter(([, markets]) => markets.size >= MIN_REFERENCE_MARKETS)
    .map(([month, markets]): [string, number] => [month, median([...markets.values()].map(median))])
    .sort(([a], [b]) => a.localeCompare(b));
}

/**
 * Each month's price as a share of the 13 months around it, for reading the season. Pepper rose about tenfold from 2002
 * to 2026, so against a calendar-year average every December looks dear: that is the climb, not the season. The first
 * and last six months have no full window and are left out, as is a month with more than two of its neighbours missing.
 */
export function detrended(months: [string, number][]): { reporting_month: string; weighted_price: number }[] {
  const index = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
  const prices = new Map(months.map(([month, price]) => [index(month), price]));
  const first = Math.min(...prices.keys()), last = Math.max(...prices.keys());
  return months.flatMap(([month, price]) => {
    const at = index(month);
    if (at - 6 < first || at + 6 > last) return [];
    let sum = 0, weight = 0, missing = 0;
    for (let offset = -6; offset <= 6; offset += 1) {
      const near = prices.get(at + offset), share = Math.abs(offset) === 6 ? 0.5 : 1;
      if (near === undefined) missing += 1; else { sum += near * share; weight += share; }
    }
    return missing > 2 ? [] : [{ reporting_month: month, weighted_price: price / (sum / weight) }];
  });
}

/** Every APMC's record over the 12 months to `today`: reports, how many were in line, and the usual gap. */
export function marketRecords(rows: PepperRow[], today: string): Record<string, PepperRecord> {
  const since = shiftDays(today, -364);
  const recent = rows.filter((row) => row.date >= since && row.date <= today);
  const near = rows.filter((row) => isReference(row.market) && row.date >= shiftDays(since, -REFERENCE_WINDOW_DAYS));
  const references = new Map([...new Set(recent.map((row) => row.date))].map((date) => [date, referenceOn(near, date)]));
  const gaps = new Map<string, number[]>();
  for (const row of recent) {
    const reference = references.get(row.date);
    if (reference) gaps.set(row.market, [...(gaps.get(row.market) ?? []), row.modal / reference.price]);
  }
  const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  return Object.fromEntries([...gaps].map(([market, ratios]) => [market, {
    reports: ratios.length, in_line: ratios.filter((ratio) => standing(ratio, 1) === "in_line").length,
    typical_gap: Math.round((middle(ratios) - 1) * 100) / 100,
  }]));
}

/** An APMC counts as agreeing with the reference price when this share of a year's reports were in line with it. */
const AGREES = 0.8;
/** This year beside last year, for the APMCs whose reports agree with the reference price; the others' would mislead. */
function pepperYearly(rows: PepperRow[], records: Record<string, PepperRecord>) {
  return thenAndNow(PEPPER_PLACES.filter(({ market }) => records[market]?.reports >= 10 && records[market].in_line / records[market].reports >= AGREES).map(({ slug, market }) => {
    const months = new Map<string, number[]>();
    for (const row of rows) if (row.market === market) months.set(row.date.slice(0, 7), [...(months.get(row.date.slice(0, 7)) ?? []), row.modal]);
    return { slug, months };
  }));
}

/** What the hub page's file carries: monthly history, a year of reference reports and two months of every APMC's. */
export function buildPepperHub(rows: PepperRow[], today: string): PepperHub {
  const year = shiftDays(today, -(366 + REFERENCE_WINDOW_DAYS)), recent = shiftDays(today, -(PEPPER_RECENT_DAYS + REFERENCE_WINDOW_DAYS + 15));
  const records = marketRecords(rows, today);
  return {
    months: referenceMonths(rows), yearly: pepperYearly(rows, records),
    rows: rows.filter((row) => row.date >= (isReference(row.market) ? year : recent)).sort((a, b) => a.date.localeCompare(b.date) || a.market.localeCompare(b.market)).map(toTuple),
    records,
  };
}

export function buildPepperTown(market: string, rows: PepperRow[], hub: PepperHub): PepperTownData | null {
  const months = new Map<string, number[]>(), years = new Map<number, number[]>(), reference = new Map<number, number[]>();
  for (const row of rows) {
    if (row.market !== market) continue;
    const month = row.date.slice(0, 7), year = Number(row.date.slice(0, 4));
    months.set(month, [...(months.get(month) ?? []), row.modal]);
    years.set(year, [...(years.get(year) ?? []), row.modal]);
  }
  if (!months.size) return null;
  for (const [month, price] of hub.months) reference.set(Number(month.slice(0, 4)), [...(reference.get(Number(month.slice(0, 4))) ?? []), price]);
  return {
    market, record: hub.records[market] ?? null,
    months: [...months].map(([month, values]): [string, number] => [month, median(values)]).sort(([a], [b]) => a.localeCompare(b)),
    years: [...years].map(([year, values]): [number, number, number | null] => [year, median(values), reference.has(year) ? median(reference.get(year)!) : null]).sort(([a], [b]) => a - b),
  };
}

/** A year worth naming on a town's chart. `latest` is the newest year when it is neither the highest nor the lowest. */
export type YearTurn = { year: number; kind: "highest" | "lowest" | "peak" | "dip" | "latest" };
/** A price must turn back by this much before the year it turned at is called a peak or a dip. */
const TURN_SHARE = 0.25;

/** The newest, highest and lowest years, then the other peaks and dips, largest swing first. */
export function turningYears(years: PepperTownData["years"]): YearTurn[] {
  if (years.length < 3) return [];
  const pick = (better: (a: number, b: number) => boolean) => years.reduce((best, item) => better(item[1], best[1]) ? item : best);
  const highest = pick((a, b) => a > b)[0], lowest = pick((a, b) => a < b)[0], latest = years.at(-1)![0];
  const swings: { year: number; kind: "peak" | "dip"; price: number }[] = [];
  let high = years[0], low = years[0], rising: boolean | null = null;
  for (const item of years) {
    if (item[1] > high[1]) high = item;
    if (item[1] < low[1]) low = item;
    if (rising !== false && item[1] <= high[1] * (1 - TURN_SHARE)) { if (high !== years[0]) swings.push({ year: high[0], kind: "peak", price: high[1] }); rising = false; low = item; }
    else if (rising !== true && item[1] >= low[1] / (1 - TURN_SHARE)) { if (low !== years[0]) swings.push({ year: low[0], kind: "dip", price: low[1] }); rising = true; high = item; }
  }
  const size = (index: number) => Math.abs(Math.log(swings[index].price / (swings[index - 1]?.price ?? years[0][1])));
  const others = swings.map((swing, index) => ({ ...swing, size: size(index) })).sort((a, b) => b.size - a.size).map(({ year, kind }): YearTurn => ({ year, kind }));
  const named: YearTurn[] = [...(latest === highest || latest === lowest ? [] : [{ year: latest, kind: "latest" as const }]), { year: highest, kind: "highest" }, { year: lowest, kind: "lowest" }];
  return [...named.sort((a, b) => Number(b.year === latest) - Number(a.year === latest)), ...others.filter((turn) => !named.some((item) => item.year === turn.year))];
}

/* ---------- cooperative rates ---------- */

/** What each cooperative publishes for pepper, under its own label. TSS's RAW PEPPER is undried and never joins the dry rates. */
export const PEPPER_COOPERATIVES = [
  { source: "tss", variety: "PEPPER", raw: false }, { source: "tms", variety: "PEPPER", raw: false },
  { source: "tumcos", variety: "black pepper", raw: false }, { source: "tss", variety: "RAW PEPPER", raw: true },
] as const;
export type PepperCooperative = (typeof PEPPER_COOPERATIVES)[number];
/** A branch with nothing newer than this is left out rather than shown as current. */
export const COOP_PEPPER_DAYS = 45;
/** First day to ask the API for: a shown rate may be compared with a report up to MAX_CHANGE_GAP_DAYS before it. */
export const coopPepperFrom = (today: string) => shiftDays(today, -(COOP_PEPPER_DAYS + MAX_CHANGE_GAP_DAYS));

/** One branch's latest average, per quintal, and its move since that branch's report before. */
export type CoopPepperRate = {
  source: PepperCooperative["source"]; raw: boolean; branch: string; date: string; minimum: number; average: number; maximum: number; change: PriceChange | null; trend?: DatedValue[] | null;
};
type CoopApiRow = { branch: string; variety: string; reporting_date: string; minimum_price: number | null; average_price: number | null; maximum_price: number | null };

export function coopPepperRates({ source, raw }: PepperCooperative, rows: CoopApiRow[]): CoopPepperRate[] {
  const newest = new Map<string, CoopApiRow>();
  for (const row of rows) if (row.average_price !== null && row.reporting_date > (newest.get(row.branch)?.reporting_date ?? "")) newest.set(row.branch, row);
  return [...newest.values()].flatMap((row) => row.minimum_price === null || row.average_price === null || row.maximum_price === null ? []
    : [{ source, raw, branch: row.branch, date: row.reporting_date, minimum: row.minimum_price, average: row.average_price, maximum: row.maximum_price,
      // TUMCOS sometimes re-dates one record, which would read as "no change" since yesterday.
      change: source === "tumcos" ? null : priceChange(row, rows),
      trend: trendOf(rows.filter((other) => other.branch === row.branch).map((other) => ({ date: other.reporting_date, price: other.average_price }))) }]);
}

/** The town a branch is in; its slug names the pepper page when it has one. */
export const coopPepperTown = (rate: Pick<CoopPepperRate, "source" | "branch">): { slug: string; en: string; kn: string } =>
  MARKET_PLACES.find((place) => place.branches[rate.source] === rate.branch) ?? { slug: "", en: rate.branch, kn: rate.branch };

/** Rates still recent enough to show, dry before raw, each cooperative together; one town's when `town` is given. */
export function coopPepperOn(rates: CoopPepperRate[], today: string, town?: string): CoopPepperRate[] {
  const since = shiftDays(today, -(COOP_PEPPER_DAYS - 1));
  const rank = (rate: CoopPepperRate) => PEPPER_COOPERATIVES.findIndex((item) => item.source === rate.source && item.raw === rate.raw);
  return rates.filter((rate) => rate.date >= since && rate.date <= today && (!town || coopPepperTown(rate).slug === town))
    .sort((a, b) => rank(a) - rank(b) || b.date.localeCompare(a.date) || b.average - a.average);
}

/* ---------- calculators ---------- */

/** Moisture the market expects of dry pepper: AGMARK's maximum for the lower (Standard) grade of cleaned pepper. */
export const STANDARD_MOISTURE = 12;
/** Dry pepper from 100 kg of threshed green berries (ICAR-IISR). */
export const DRY_RECOVERY = { low: 33, high: 37 } as const;

/** Percent from the fair price at which an offer stops being above, in line and a little below. */
export const OFFER_BANDS = { above: 3, same: -3, slightly_below: -10 } as const;

export type OfferCheck = {
  /** The reference per kg, adjusted for the pepper's own moisture. */
  fair: number; difference: number; percent: number; total: number;
  verdict: "above" | "same" | "slightly_below" | "well_below";
};

/**
 * An offer per kg against the reference price per quintal. Wetter pepper holds less pepper: at 16% moisture a kilo has
 * 84/88 of the dry matter of a kilo at 12%, so the comparison price falls in that proportion.
 */
export function checkOffer(offerPerKg: number, kilos: number, moisture: number, referencePerQuintal: number): OfferCheck | null {
  if (!(offerPerKg > 0) || !(kilos > 0) || !(moisture >= 5 && moisture <= 40) || !(referencePerQuintal > 0)) return null;
  const fair = (referencePerQuintal / 100) * ((100 - moisture) / (100 - STANDARD_MOISTURE));
  const difference = offerPerKg - fair, percent = (difference / fair) * 100;
  return { fair, difference, percent, total: difference * kilos,
    verdict: percent > OFFER_BANDS.above ? "above" : percent >= OFFER_BANDS.same ? "same" : percent >= OFFER_BANDS.slightly_below ? "slightly_below" : "well_below" };
}

/** Dry pepper and its value from threshed green berries, and the green price per kg at which selling green pays the same. */
export function dryFromGreen(greenKg: number, referencePerQuintal: number) {
  if (!(greenKg > 0) || !(referencePerQuintal > 0)) return null;
  const perKg = referencePerQuintal / 100;
  const at = (recovery: number) => ({ dry: greenKg * recovery / 100, value: greenKg * recovery / 100 * perKg, green_price: perKg * recovery / 100 });
  return { low: at(DRY_RECOVERY.low), high: at(DRY_RECOVERY.high) };
}

/* ---------- places ---------- */

export type PepperPlace = {
  slug: string; en: string; kn: string; alias?: string; district: { en: string; kn: string }; market: string;
  /** "new": first reported in 2026, so there are no past years to promise. "few": also under 5 reports, so kept out of search. */
  history?: "new" | "few";
};

const HASSAN = { en: "Hassan", kn: "ಹಾಸನ" }, MANDYA = { en: "Mandya", kn: "ಮಂಡ್ಯ" };
/** Pepper APMCs that are not arecanut towns, so they are not in MARKET_PLACES. */
const PEPPER_ONLY: PepperPlace[] = [
  { slug: "sakleshpur", en: "Sakleshpur", kn: "ಸಕಲೇಶಪುರ", alias: "Sakaleshpura", district: HASSAN, market: "Sakaleshpura APMC" },
  { slug: "belur", en: "Belur", kn: "ಬೇಲೂರು", district: HASSAN, market: "Belur APMC" },
  { slug: "hassan", en: "Hassan", kn: "ಹಾಸನ", district: HASSAN, market: "Hassan APMC" },
  { slug: "kushalnagar", en: "Kushalnagar", kn: "ಕುಶಾಲನಗರ", district: { en: "Kodagu", kn: "ಕೊಡಗು" }, market: "APMC Somavarpet Head Quarter Kushalnagar", history: "new" },
  { slug: "doddaballapur", en: "Doddaballapur", kn: "ದೊಡ್ಡಬಳ್ಳಾಪುರ", district: { en: "Bengaluru Rural", kn: "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ" }, market: "Doddaballapur APMC", history: "new" },
  { slug: "bengaluru", en: "Bengaluru", kn: "ಬೆಂಗಳೂರು", alias: "Bangalore", district: { en: "Bengaluru Urban", kn: "ಬೆಂಗಳೂರು ನಗರ" }, market: "Bengaluru APMC", history: "new" },
  { slug: "malur", en: "Malur", kn: "ಮಾಲೂರು", district: { en: "Kolar", kn: "ಕೋಲಾರ" }, market: "Malur APMC", history: "few" },
  { slug: "mandya", en: "Mandya", kn: "ಮಂಡ್ಯ", district: MANDYA, market: "Mandya APMC", history: "few" },
  { slug: "srirangapattana", en: "Srirangapattana", kn: "ಶ್ರೀರಂಗಪಟ್ಟಣ", district: MANDYA, market: "Srirangapattana APMC", history: "few" },
  { slug: "vijayapura", en: "Vijayapura", kn: "ವಿಜಯಪುರ", alias: "Bijapur", district: { en: "Vijayapura", kn: "ವಿಜಯಪುರ" }, market: "Vijayapura APMC", history: "few" },
];
/** Every APMC that reported pepper in the 12 months to December 2026 has a page, so every row of the town list opens one. */
const PAGE_SLUGS = ["sirsi", "siddapur", "yellapur", "sagara", "shivamogga", "thirthahalli", "hosanagara", "bhadravathi", "kumta", "madikeri", "gonikoppal", "somwarpet",
  "kushalnagar", "chikkamagaluru", "mudigere", "koppa", "kadur", "sakleshpur", "belur", "hassan", "puttur", "sullia", "belthangady", "bantwal", "mangaluru", "karkala",
  "channagiri", "mysuru", "bengaluru", "doddaballapur", "malur", "mandya", "srirangapattana", "vijayapura"];
/** Arecanut towns whose pepper reports are as young as those marked above. */
const YOUNG: Record<string, PepperPlace["history"]> = { mysuru: "new", bhadravathi: "few" };
const KNOWN: PepperPlace[] = [
  ...MARKET_PLACES.flatMap(({ apmc, slug, en, kn, alias, district }) => apmc ? [{ slug, en, kn, alias, district, market: apmc, history: YOUNG[slug] }] : []), ...PEPPER_ONLY];
export const PEPPER_PLACES: PepperPlace[] = PAGE_SLUGS.map((slug) => KNOWN.find((place) => place.slug === slug)!);
/** The towns with enough reports to be listed for search engines and in the page's own index of towns. */
export const PEPPER_LISTED = PEPPER_PLACES.filter((place) => place.history !== "few");

export const pepperMarketName = (market: string): { en: string; kn: string } =>
  KNOWN.find((place) => place.market === market) ?? { en: market.replace(/\s*APMC\s*/, ""), kn: market.replace(/\s*APMC\s*/, "") };
export const pepperPlaceOf = (market: string) => PEPPER_PLACES.find((place) => place.market === market);
export const pepperPlaceFromPath = (path: string) => PEPPER_PLACES.find((place) => pepperTownPath(place.slug) === path);

const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const aliasesOf = (place: PepperPlace) => [...new Set([...(place.alias ? [place.alias] : []), ...placeSpellings(place.en)].map(slugOf))].filter((slug) => slug !== place.slug);
export function pepperPlaceBySlug(slug: string | undefined) {
  const key = slug?.toLowerCase();
  return key ? PEPPER_PLACES.find((place) => place.slug === key) ?? PEPPER_PLACES.find((place) => aliasesOf(place).includes(key)) : undefined;
}
/** Cloudflare Pages redirects: other spellings of each town, and the names people type for the crop. */
export const pepperRedirects = () => [
  ...["/pepper", "/kalu-menasu", "/kari-menasu"].map((path) => `${path} ${PEPPER_PATH} 301`),
  ...PEPPER_PLACES.flatMap((place) => aliasesOf(place).map((alias) => `${pepperTownPath(alias)} ${pepperTownPath(place.slug)} 301`)),
];

/** The cooperatives whose pepper rates a town's page shows. */
export const pepperSources = (slug: string) => {
  const branches = MARKET_PLACES.find((place) => place.slug === slug)?.branches;
  return [...new Set(PEPPER_COOPERATIVES.map((item) => item.source))].filter((source) => branches?.[source]);
};

/**
 * Where a page written for arecanut leads once black pepper is chosen: the pepper page that answers the same question.
 * Undefined for pages that show either crop themselves (compare, prices, trends) or that have no pepper data.
 */
export function pepperAddress(pathname: string): string | undefined {
  const own: Record<string, string> = { "/": PEPPER_PATH, "/monthly-trends": PEPPER_PATH, "/sell-or-hold": `${PEPPER_PATH}#pepper-at-wait`, "/decision-tools": `${PEPPER_PATH}#pepper-at-check` };
  const town = /^\/market\/([^/]+)$/.exec(pathname)?.[1];
  if (!town) return own[pathname];
  const place = pepperPlaceBySlug(town);
  return place ? pepperTownPath(place.slug) : `/market?commodity=${PEPPER_COMMODITY_CODE}`;
}

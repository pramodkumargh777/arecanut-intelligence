/**
 * Small cardamom prices (docs/CARDAMOM.md), from the Spices Board's e-auctions. Pure functions and plain data, so the
 * site build (cardamom-build.ts) and the app compute the same numbers from the same auctions.
 *
 * An auction's average is already weighted by what sold in it, so every average here (a day, a week, a month, an
 * auctioneer) weights each auction by its kilos: total money over total weight. Prices are ₹ a kg.
 */
import { calendarDateToTime, DAY_MS } from "../../../shared/dates";
import type { Auction } from "../../../shared/cardamom";
import { median } from "./townHistory";

export type { Auction };
export const CARDAMOM_PATH = "/cardamom";
export const CARDAMOM_GUIDE_PATH = "/guide/cardamom";
export const CARDAMOM_FILE = "/cardamom-data/latest.json";
export const CARDAMOM_AUCTIONEERS_FILE = "/cardamom-data/auctioneers.json";
export const cardamomYearFile = (year: number) => `/cardamom-data/year-${year}.json`;

/** Continuous records start in May 2015; two lone auctions before it are kept out of the history. */
export const CARDAMOM_SINCE = "2015-05";
/** A day's average is within 1.3% of its week's in the usual case, but the week does not hang on who held that day's auction. */
export const WEEK_DAYS = 7;
/** An auctioneer with no auction in this long is left out of "latest" lists. */
export const CARDAMOM_RECENT_DAYS = 30;
/** Days of auctions the main file carries: a year, plus the week and month a year-on-year comparison needs. */
const FILE_DAYS = 400;

/** An auction as the data files store it. */
export type AuctionTuple = [id: number, date: string, auctioneer: string, lots: number, arrived: number, sold: number, minimum: number | null, average: number, maximum: number];
export type CardamomMonth = [month: string, price: number, tonnes: number];
export type CardamomHub = { months: CardamomMonth[]; auctions: AuctionTuple[]; years: [first: number, last: number] };

export const toAuctionTuple = (item: Auction): AuctionTuple => [item.id, item.date, item.auctioneer, item.lots, item.arrived, item.sold, item.minimum, item.average, item.maximum];
export const fromAuctionTuple = ([id, date, auctioneer, lots, arrived, sold, minimum, average, maximum]: AuctionTuple): Auction => ({ id, date, auctioneer, lots, arrived, sold, minimum, average, maximum });

const shiftDays = (date: string, days: number) => new Date(calendarDateToTime(date) + days * DAY_MS).toISOString().slice(0, 10);
const byDate = (a: Auction, b: Auction) => b.date.localeCompare(a.date) || b.id - a.id;

/**
 * The build's auctions with a live reading over them. The API lists every auction from `from` on, so its list replaces
 * the build's for those days: an auction the Spices Board has since taken down goes, rather than staying beside it.
 */
export function mergeAuctions(built: Auction[], live: Auction[], from: string): Auction[] {
  return (live.length ? [...built.filter((item) => item.date < from), ...live] : [...built]).sort(byDate);
}

/** Money over weight; null for no auctions. */
export function weightedAverage(auctions: Pick<Auction, "average" | "sold">[]): number | null {
  const sold = auctions.reduce((sum, item) => sum + item.sold, 0);
  return sold > 0 ? auctions.reduce((sum, item) => sum + item.average * item.sold, 0) / sold : null;
}

export type AuctionSummary = { average: number; minimum: number | null; maximum: number; sold: number; arrived: number; lots: number; auctions: number };
export function summarise(auctions: Auction[]): AuctionSummary | null {
  const average = weightedAverage(auctions);
  if (average === null) return null;
  const minimums = auctions.flatMap((item) => item.minimum === null ? [] : [item.minimum]), total = (key: "sold" | "arrived" | "lots") => auctions.reduce((sum, item) => sum + item[key], 0);
  return { average, minimum: minimums.length ? Math.min(...minimums) : null, maximum: Math.max(...auctions.map((item) => item.maximum)), sold: total("sold"), arrived: total("arrived"), lots: total("lots"), auctions: auctions.length };
}

export type AuctionDay = AuctionSummary & { date: string; list: Auction[] };
/** Auction days, newest first. */
export function auctionDays(auctions: Auction[]): AuctionDay[] {
  const days = new Map<string, Auction[]>();
  for (const item of auctions) days.set(item.date, [...(days.get(item.date) ?? []), item]);
  return [...days].sort(([a], [b]) => b.localeCompare(a)).map(([date, list]) => ({ date, list: list.sort(byDate), ...summarise(list)! }));
}

export const auctionsBetween = (auctions: Auction[], from: string, to: string) => auctions.filter((item) => item.date >= from && item.date <= to);
/** All auctions in the week ending on `date`, as one. */
export const weekTo = (auctions: Auction[], date: string) => summarise(auctionsBetween(auctions, shiftDays(date, -(WEEK_DAYS - 1)), date));

/** The week to the newest auction against the week `days` before it, as a fraction; null when either had no auction. */
export function cardamomChange(auctions: Auction[], newest: string, days: number): number | null {
  const now = weekTo(auctions, newest), then = weekTo(auctions, shiftDays(newest, -days));
  return now && then ? now.average / then.average - 1 : null;
}

/** Each month's average price and the tonnes sold, from May 2015. */
export function cardamomMonths(auctions: Auction[]): CardamomMonth[] {
  const months = new Map<string, Auction[]>();
  for (const item of auctions) { const month = item.date.slice(0, 7); if (month >= CARDAMOM_SINCE) months.set(month, [...(months.get(month) ?? []), item]); }
  return [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, list]) => [month, Math.round(weightedAverage(list)! * 100) / 100, Math.round(list.reduce((sum, item) => sum + item.sold, 0) / 100) / 10]);
}

/** Tonnes sold in each calendar month in a middle year, over the complete years; null for a month with under three. */
export function usualTonnes(months: CardamomMonth[], thisYear: number): (number | null)[] {
  return Array.from({ length: 12 }, (_, index) => {
    const own = months.filter(([month]) => Number(month.slice(5)) === index + 1 && Number(month.slice(0, 4)) < thisYear).map(([, , tonnes]) => tonnes);
    return own.length >= 3 ? median(own) : null;
  });
}

/** The last six months beside the same months a year before, newest first. The running month joins them after its first week. */
export function monthsBesideLastYear(months: CardamomMonth[], today: string, count = 6): [month: string, then: number, now: number][] {
  const price = new Map(months.map(([month, value]) => [month, value]));
  const running = Number(today.slice(8, 10)) <= WEEK_DAYS ? today.slice(0, 7) : "";
  return months.filter(([month]) => month !== running).reverse().slice(0, count).flatMap(([month, now]): [string, number, number][] => {
    const then = price.get(`${Number(month.slice(0, 4)) - 1}${month.slice(4)}`);
    return then === undefined ? [] : [[month, then, now]];
  });
}

/* ---------- auctioneers ---------- */

/** The licensed auctioneers' names as people write them; the source mixes capitals, spacing and company endings. */
const NAMES: Record<string, string> = {
  "Mas Enterprises, Vandanmettu": "Mas Enterprises", "South Indian Green Cardamom Company Ltd, Kochi": "South Indian Green Cardamom", "Header Systems (India) Limited, Nedumkandam": "Header Systems",
  "The Kerala Cardamom Processing and Marketing Company Limited, Thekkady": "Kerala Cardamom (KCPMC)", "Green House Cardamom Mktg.India Pvt. Ltd": "Green House Cardamom", "IDUKKI Dist.TRADITIONAL CARDAMOM PRODUCER COMPANY Ltd": "Idukki Traditional Producers",
  "SUGANDHAGIRI SPICES PROMOTERS&TRADERS Pvt Ltd": "Sugandhagiri Spices", "CARDAMOM GROWERSFOREVER PRIVATE LIMITED": "Cardamom Growers Forever", "THE CARDAMOM PLANTERS MARKETING CO-OPERATIVE SOCIETY LIMITED": "Cardamom Planters Co-operative (CPMCS)",
  "Cardamom Planters' Association, Santhanpara": "Cardamom Planters' Association", "Spice More Trading Company, Kumily": "Spice More Trading", "VANDANMEDU GREEN GOLD CARDAMOM PRODUCER CoLtd": "Vandanmedu Green Gold Producers",
  "Green Cardamom Trading Company": "Green Cardamom Trading", "STATE TRADING CORPORATION": "State Trading Corporation", "RNS SPICES": "RNS Spices", "SOUTH INDIAN CARDAMOM ONLINE AUCTION PRIVATE LIMITED": "South Indian Online Auction",
  "IDUKKI MAHILA CARDAMOM PRODUCER COMPANY LIMITED": "Idukki Mahila Producers", "CLIMATE NATURAL SPICES PRIVATE LIMITED": "Climate Natural Spices", "The Cardamom Processing & Marketing Co-Operative Society Ltd, Kumily": "Cardamom Processing Co-operative, Kumily",
  "SPECIALITY INDIAN FOOD PARKS EXPORTS PRIVATE LIMITED": "Speciality Indian Food Parks", "KOKO SPICES PRIVATE LIMITED": "Koko Spices",
};
/** A name not in the list above (a newly licensed auctioneer) is shown in ordinary capitals. */
export const auctioneerName = (name: string) => NAMES[name] ?? name.replace(/\b(pvt|private|ltd|limited)\b\.?/gi, "").replace(/\s+/g, " ").trim().toLowerCase().replace(/(^|[\s(&-])\p{L}/gu, (letter) => letter.toUpperCase());

/**
 * How an auctioneer's auctions compare over a period. They hold auctions on different days, so each one is measured
 * against every auction of its own week: `gap` is the usual difference, not a rise or fall in the market between them.
 */
export type AuctioneerRecord = AuctionSummary & { auctioneer: string; latest: Auction; gap: number | null };
export function auctioneerRecords(auctions: Auction[], from: string, to: string): AuctioneerRecord[] {
  const own = new Map<string, Auction[]>();
  for (const item of auctionsBetween(auctions, from, to)) own.set(item.auctioneer, [...(own.get(item.auctioneer) ?? []), item]);
  const weeks = new Map<string, number | null>();
  // The week around the auction, both sides, so a rising market does not flatter whoever sold last.
  const around = (date: string) => { if (!weeks.has(date)) weeks.set(date, weightedAverage(auctionsBetween(auctions, shiftDays(date, -3), shiftDays(date, 3)))); return weeks.get(date)!; };
  return [...own].map(([auctioneer, list]) => {
    const usual = weightedAverage(list.map((item) => ({ average: around(item.date) ?? item.average, sold: item.sold })));
    const summary = summarise(list)!;
    return { auctioneer, latest: [...list].sort(byDate)[0], gap: usual ? summary.average / usual - 1 : null, ...summary };
  }).sort((a, b) => b.average - a.average);
}

/** Monthly averages of each auctioneer still holding auctions, for the comparison chart. */
export function auctioneerMonths(auctions: Auction[], today: string): Record<string, [month: string, price: number][]> {
  const active = new Set(auctionsBetween(auctions, shiftDays(today, -365), today).map((item) => item.auctioneer));
  return Object.fromEntries([...active].map((name) => [name, cardamomMonths(auctions.filter((item) => item.auctioneer === name)).map(([month, price]): [string, number] => [month, price])]));
}

export function buildCardamomHub(auctions: Auction[], today: string): CardamomHub {
  const months = cardamomMonths(auctions), since = shiftDays(today, -FILE_DAYS);
  return { months, auctions: auctions.filter((item) => item.date >= since).sort(byDate).map(toAuctionTuple), years: [Number(months[0]?.[0].slice(0, 4) ?? today.slice(0, 4)), Number(months.at(-1)?.[0].slice(0, 4) ?? today.slice(0, 4))] };
}

/* ---------- calculators ---------- */

/** Percent either side of the week's average that still counts as the average. */
export const ABOUT_AVERAGE = 3;
export type CardamomOffer = { difference: number; percent: number; total: number; verdict: "above" | "about" | "below" | "under_lowest" };
/**
 * An offer per kg against the week's auctions. Lots in one auction sell for about 20% either side of its average, by size
 * and colour, so an offer under the average may still be right for smaller or paler capsules; under the week's cheapest
 * lot it is not.
 */
export function checkCardamomOffer(offer: number, kilos: number, week: Pick<AuctionSummary, "average" | "minimum">): CardamomOffer | null {
  if (!(offer > 0) || !(kilos > 0)) return null;
  const difference = offer - week.average, percent = (difference / week.average) * 100;
  return { difference, percent, total: difference * kilos,
    verdict: percent > ABOUT_AVERAGE ? "above" : percent >= -ABOUT_AVERAGE ? "about" : week.minimum !== null && offer < week.minimum ? "under_lowest" : "below" };
}

/**
 * Cured cardamom from 100 kg of fresh capsules. ICAR-IISR's guide gives 80% moisture at harvest and 10–12% after curing,
 * which is 22–23 kg by dry matter, and a recovery of 20–25% for a variety it lists.
 */
export const CURED_RECOVERY = { low: 20, high: 25 } as const;
export function curedFromFresh(freshKg: number, perKg: number) {
  if (!(freshKg > 0) || !(perKg > 0)) return null;
  const at = (recovery: number) => ({ cured: freshKg * recovery / 100, value: freshKg * recovery / 100 * perKg, fresh_price: perKg * recovery / 100 });
  return { low: at(CURED_RECOVERY.low), high: at(CURED_RECOVERY.high) };
}

/** Cloudflare Pages redirects for the names people type. */
export const cardamomRedirects = () => ["/elakki", "/yelakki", "/elaichi", "/cardamom-price"].map((path) => `${path} ${CARDAMOM_PATH} 301`);

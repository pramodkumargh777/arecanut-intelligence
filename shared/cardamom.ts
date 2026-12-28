/**
 * Small cardamom e-auctions as the Spices Board publishes them (docs/CARDAMOM.md): one record per auction, every figure
 * a hand-typed string. The API (api/src/cardamom.ts) and the site build (frontend/cardamom-build.ts) clean them with
 * these same rules, so a price shown on the page and one stored in the database can never differ.
 *
 * A figure is read or left out, never corrected: "5,11,177 kg sold of 52,094" is a typing error, but which digit is
 * wrong is not ours to say.
 */
import { calendarDateToTime, DAY_MS, isCalendarDate } from "./dates";

export const CARDAMOM_SOURCE_URL = "https://www.indianspices.com/marketing/price/domestic/daily-price-small.html";

/** A record as the page's own data list carries it. */
export type RawAuction = {
  id: string; auctioneer: string; auction_date: string; no_of_lots: string; total_qty_arrived: string; qty_sold: string;
  maxprice: string; avgprice: string; minprice: string;
};
export const RAW_AUCTION_FIELDS = ["id", "auctioneer", "auction_date", "no_of_lots", "total_qty_arrived", "qty_sold", "maxprice", "avgprice", "minprice"] as const satisfies readonly (keyof RawAuction)[];

/** Prices in ₹ a kg, quantities in kg. `minimum` is null where the source gives none (mostly 2014–2015). */
export type Auction = {
  id: number; date: string; auctioneer: string; lots: number; arrived: number; sold: number; minimum: number | null; average: number; maximum: number;
};
export type AuctionOutcome = { record: RawAuction } & (
  | { status: "published"; auction: Auction }
  | { status: "held"; auction: Auction; reason: string }
  | { status: "rejected"; auction: null; reason: string });

/** "36,015.7", "1,148 .00", "3666..00" and "70218." are one number each; "3169.59.00" could be two, so it is not read. */
export function auctionNumber(text: string): number | null {
  const plain = text.replace(/[\s,]/g, "").replace(/\.{2,}/g, ".").replace(/\.$/, "");
  return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : null;
}

/** Days either side of an auction whose averages it is compared with, and how far from their middle it may be. */
const NEAR_DAYS = 10;
const FAR = 0.4;
/** Fewer neighbours than this say nothing about whether a price is odd. */
const MIN_NEAR = 3;

const middle = (values: number[]) => { const sorted = [...values].sort((a, b) => a - b), at = Math.floor(sorted.length / 2); return sorted.length % 2 ? sorted[at] : (sorted[at - 1] + sorted[at]) / 2; };

function read(record: RawAuction, today: string): Auction | string {
  const [lots, arrived, sold, maximum, average] = [record.no_of_lots, record.total_qty_arrived, record.qty_sold, record.maxprice, record.avgprice].map(auctionNumber);
  const minimum = auctionNumber(record.minprice), id = Number(record.id);
  if (!Number.isInteger(id) || id <= 0) return "The record has no number.";
  if (!isCalendarDate(record.auction_date) || record.auction_date > today) return "The auction date is missing or in the future.";
  if (!record.auctioneer.trim()) return "The auctioneer is missing.";
  if (lots === null || arrived === null || sold === null || maximum === null || average === null) return "A figure cannot be read as one number.";
  if (!(sold > 0) || !(average > 0)) return "Nothing was sold.";
  if (sold > arrived) return "More was sold than arrived.";
  if (average > maximum || (minimum !== null && minimum > average)) return "The average is outside the lowest and highest price.";
  return { id, date: record.auction_date, auctioneer: record.auctioneer.replace(/\s+/g, " ").trim(), lots, arrived, sold, minimum: minimum || null, average, maximum };
}

/**
 * Every record with what became of it. Rejected: unreadable, impossible, or a repeat of the same auction. Held: an
 * average more than 40% from the auctions around it. No real move in eleven years came near that; the one record it
 * catches (July 2023 at 2024's price) carries the wrong year. If prices ever do jump, the days that follow agree with
 * the first one and it is released on the next reading.
 */
export function cleanAuctions(records: RawAuction[], today: string): AuctionOutcome[] {
  const seen = new Set<string>();
  const outcomes = [...records].sort((a, b) => Number(a.id) - Number(b.id)).map((record): AuctionOutcome => {
    const auction = read(record, today);
    if (typeof auction === "string") return { record, status: "rejected", auction: null, reason: auction };
    const same = [auction.date, auction.auctioneer.toLowerCase(), auction.lots, auction.sold].join("|");
    if (seen.has(same)) return { record, status: "rejected", auction: null, reason: "The same auction is listed twice." };
    seen.add(same);
    return { record, status: "published", auction };
  });
  const dated = outcomes.flatMap((item) => item.auction ? [{ id: item.auction.id, day: calendarDateToTime(item.auction.date) / DAY_MS, average: item.auction.average }] : [])
    .sort((a, b) => a.day - b.day);
  let start = 0;
  const near = new Map(dated.map((item) => {
    while (dated[start].day < item.day - NEAR_DAYS) start += 1;
    const others: number[] = [];
    for (let at = start; at < dated.length && dated[at].day <= item.day + NEAR_DAYS; at += 1) if (dated[at].id !== item.id) others.push(dated[at].average);
    return [item.id, others.length >= MIN_NEAR ? middle(others) : null] as const;
  }));
  return outcomes.map((item): AuctionOutcome => {
    if (item.status !== "published") return item;
    const usual = near.get(item.auction.id) ?? null;
    return usual !== null && Math.abs(item.auction.average / usual - 1) > FAR
      ? { ...item, status: "held", reason: `The average is more than ${FAR * 100}% from the auctions around it.` } : item;
  });
}

export const publishedAuctions = (outcomes: AuctionOutcome[]): Auction[] => outcomes.flatMap((item) => item.status === "published" ? [item.auction] : []);

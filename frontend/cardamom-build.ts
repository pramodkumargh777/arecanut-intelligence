/**
 * Cardamom at build time (docs/CARDAMOM.md): reads the committed archive of Spices Board auctions and the weeks after it
 * from the API, and gives vite.config.ts the data files the pages load and the plain HTML search engines read. The
 * numbers come from the same functions the app uses (src/services/cardamom.ts), so both always agree.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { cleanAuctions, publishedAuctions, type Auction, type RawAuction } from "../shared/cardamom";
import { formatCalendarDate, formatPeriodKannada, MONTH_NAMES_EN, MONTH_NAMES_KN } from "../shared/dates";
import { holdHistory } from "../shared/hold-history";
import {
  auctionDays, auctioneerMonths, auctioneerName, auctioneerRecords, buildCardamomHub, CARDAMOM_AUCTIONEERS_FILE, CARDAMOM_FILE, CARDAMOM_GUIDE_PATH, CARDAMOM_PATH, cardamomChange, cardamomYearFile, CARDAMOM_SINCE, mergeAuctions, toAuctionTuple, weekTo, type CardamomHub,
} from "./src/services/cardamom";
import { CARDAMOM_GRADES, CARDAMOM_GUIDE, CARDAMOM_PRODUCTION, CARDAMOM_SIZES, CARDAMOM_SOURCES, cardamomFaq, cardamomSeason } from "./src/services/cardamomContent";
import { CARDAMOM_GUIDE_DATA, guideFigure, guidePhotos } from "./src/services/cropGuides";
import { linkableUrl } from "./src/services/sourceLinks";

export type CardamomBuild = { auctions: Auction[]; hub: CardamomHub; today: string };

const shiftDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
/** Archive days read again from the API, in case the Spices Board corrected or withdrew one after the archive was made. */
const OVERLAP_DAYS = 45;

async function readApi(apiUrl: string, from: string): Promise<Auction[]> {
  const response = await fetch(`${apiUrl}/cardamom/auctions?from=${from}`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json() as { data: Auction[]; truncated: boolean };
  if (body.truncated) throw new Error("the API holds more auctions than one reading carries; refresh the archive (docs/CARDAMOM.md)");
  return body.data;
}

/** One build's auctions. The archive alone is enough for the pages: if the API cannot be read they show its last day, dated. */
export async function loadCardamom(archiveDir: string, apiUrl?: string): Promise<CardamomBuild | null> {
  let records: RawAuction[];
  try { records = JSON.parse(gunzipSync(readFileSync(resolve(archiveDir, "auctions.json.gz"))).toString("utf8")) as RawAuction[]; } catch { return null; }
  // India's date, as every page counts days.
  const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  // Newest first, as every page below reads them, whether or not the API answers.
  let auctions = mergeAuctions(publishedAuctions(cleanAuctions(records, today)).filter((item) => item.date >= CARDAMOM_SINCE), [], "");
  if (apiUrl) {
    const newest = auctions.reduce((latest, item) => item.date > latest ? item.date : latest, "");
    try {
      const live = await readApi(apiUrl, shiftDays(newest, -OVERLAP_DAYS));
      // A database still filling, or behind the archive, must not take auctions away.
      if (live.length && live[0].date >= newest) auctions = mergeAuctions(auctions, live, live.at(-1)!.date > shiftDays(newest, -OVERLAP_DAYS + 10) ? live.at(-1)!.date : shiftDays(newest, -OVERLAP_DAYS));
    } catch (error) { console.warn(`Recent cardamom auctions were not read; the pages carry the archive only: ${error instanceof Error ? error.message : error}`); }
  }
  return { auctions, hub: buildCardamomHub(auctions, today), today };
}

/** Every data file the pages read, by address. */
export function cardamomFiles({ auctions, hub, today }: CardamomBuild): Map<string, unknown> {
  const files = new Map<string, unknown>([[CARDAMOM_FILE, hub], [CARDAMOM_AUCTIONEERS_FILE, auctioneerMonths(auctions, today)]]);
  for (let year = hub.years[0]; year <= hub.years[1]; year += 1) files.set(cardamomYearFile(year), auctions.filter((item) => item.date.startsWith(`${year}`) && item.date >= CARDAMOM_SINCE).map(toAuctionTuple));
  return files;
}

/* ---------- HTML ---------- */

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const both = (text: { kn: string; en: string }) => `<p lang="kn">${escapeHtml(text.kn)}</p><p lang="en">${escapeHtml(text.en)}</p>`;
const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const count = (value: number) => Math.round(value).toLocaleString("en-IN");
const dated = (date: string) => `<time datetime="${date}">${formatPeriodKannada(date)} · ${formatCalendarDate(date)}</time>`;
const signed = (fraction: number) => { const percent = Math.round(fraction * 100); return percent === 0 ? "0%" : `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`; };
const range = (minimum: number | null, maximum: number) => minimum === null ? `– ${rupees(maximum)}` : `${rupees(minimum)} – ${rupees(maximum)}`;
const sources = (items: { label: string; url: string }[]) => `<p>ಮೂಲ · Source: ${items.map((source) => { const url = linkableUrl(source.url); return url ? `<a href="${url}" rel="noopener">${escapeHtml(source.label)}</a>` : escapeHtml(source.label); }).join(", ")}</p>`;
const table = (head: string[], rows: string[][]) => `<table><thead><tr>${head.map((cell) => `<th>${cell}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const links = () => `<ul>${[["", "ಇಂದಿನ ಏಲಕ್ಕಿ ಧಾರಣೆ · Cardamom price today"], ["/compare", "ಹರಾಜುಗಳ ಹೋಲಿಕೆ · Compare cardamom auctions"], ["/sell-or-wait", "ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ · Sell cardamom now or wait"], ["/prices", "ಎಲ್ಲ ಹರಾಜುಗಳು · Every cardamom auction since 2015"]]
  .map(([path, label]) => `<li><a href="${CARDAMOM_PATH}${path}">${label}</a></li>`).join("")}<li><a href="${CARDAMOM_GUIDE_PATH}">${escapeHtml(CARDAMOM_GUIDE.title.kn)} · ${escapeHtml(CARDAMOM_GUIDE.title.en)}</a></li></ul>`;
const page = (title: string, body: string) => `<main class="static-page"><h1>${title}</h1>${body}${links()}${sources([CARDAMOM_SOURCES.auctions])}</main>`;

/** A year a row: its average and its lowest and highest month. Black pepper's pages use it too. */
export function yearTable(months: readonly (readonly [string, number, ...number[]])[], format: (price: number) => string) {
  const years = new Map<string, number[]>();
  for (const [month, price] of months) years.set(month.slice(0, 4), [...(years.get(month.slice(0, 4)) ?? []), price]);
  return table(["ವರ್ಷ · Year", "ಸರಾಸರಿ · Average", "ಕಡಿಮೆ ತಿಂಗಳು · Lowest month", "ಹೆಚ್ಚು ತಿಂಗಳು · Highest month"], [...years].reverse().map(([year, prices]) => [year, format(prices.reduce((sum, price) => sum + price, 0) / prices.length), format(Math.min(...prices)), format(Math.max(...prices))]));
}

export function cardamomHubHtml({ auctions, hub }: CardamomBuild) {
  const days = auctionDays(auctions.slice(0, 400)), latest = days[0], week = weekTo(auctions, latest.date)!;
  const change = (value: number | null, label: string) => value === null ? "" : `<li>${label}: ${signed(value)}</li>`;
  const season = cardamomSeason(hub.months);
  return page("ಇಂದಿನ ಏಲಕ್ಕಿ ಧಾರಣೆ · Cardamom (elakki) price today",
    `<p><strong>${rupees(latest.average)}</strong> ಪ್ರತಿ ಕೆ.ಜಿ.ಗೆ · per kg, ${dated(latest.date)}. ${range(latest.minimum, latest.maximum)}; ${count(latest.sold)} kg.</p>`
    + both({ kn: "ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್‌ನ ಸಣ್ಣ ಏಲಕ್ಕಿ ಇ-ಹರಾಜಿನ ಸರಾಸರಿ ದರ (ಪುಟ್ಟಡಿ ಮತ್ತು ಬೋಡಿನಾಯಕನೂರು).", en: "The average price of small cardamom at the Spices Board's e-auctions (Puttady and Bodinayakanur)." })
    + `<ul><li>7 ದಿನಗಳ ಸರಾಸರಿ · 7-day average: ${rupees(week.average)}</li>${change(cardamomChange(auctions, latest.date, 30), "30 ದಿನಗಳಲ್ಲಿ · over 30 days")}${change(cardamomChange(auctions, latest.date, 365), "ಒಂದು ವರ್ಷದಲ್ಲಿ · over a year")}</ul>`
    + `<h2>ಇತ್ತೀಚಿನ ಹರಾಜುಗಳು · Recent cardamom auctions</h2>${table(["ದಿನಾಂಕ · Date", "ಸರಾಸರಿ ₹/ಕೆ.ಜಿ. · Average ₹/kg", "ಕನಿಷ್ಠ – ಗರಿಷ್ಠ · Range", "ಮಾರಾಟ ಕೆ.ಜಿ. · Sold kg"], days.slice(0, 14).map((day) => [dated(day.date), rupees(day.average), range(day.minimum, day.maximum), count(day.sold)]))}`
    + (season ? `<h2>ಯಾವ ತಿಂಗಳಲ್ಲಿ ಹೆಚ್ಚು ಬೆಲೆ · Which months pay more</h2>${both(season)}` : "")
    + `<h2>ವರ್ಷವಾರು ಏಲಕ್ಕಿ ದರ · Cardamom price by year, per kg</h2>${yearTable(hub.months, rupees)}`);
}

export function cardamomCompareHtml({ auctions }: CardamomBuild) {
  const newest = auctionDays(auctions.slice(0, 60))[0].date, records = auctioneerRecords(auctions, shiftDays(newest, -89), newest);
  return page("ಏಲಕ್ಕಿ ಹರಾಜುಗಳ ಹೋಲಿಕೆ · Compare cardamom auctions",
    both({ kn: "ಕಳೆದ 90 ದಿನಗಳಲ್ಲಿ ಪ್ರತಿ ಹರಾಜುದಾರರ ಸರಾಸರಿ ದರ, ಮತ್ತು ಅದೇ ವಾರಗಳ ಎಲ್ಲ ಹರಾಜುಗಳಿಗಿಂತ ಎಷ್ಟು ಬೇರೆ.", en: "What each auctioneer's sales averaged over the last 90 days, and how far that is from every auction of the same weeks." })
    + `<h2>ಹರಾಜುದಾರರ ಸರಾಸರಿ ದರ · Average price by auctioneer</h2>` + table(["ಹರಾಜುದಾರ · Auctioneer", "ಸರಾಸರಿ ₹/ಕೆ.ಜಿ. · Average ₹/kg", "ಅದೇ ವಾರಗಳಿಗೆ · vs same weeks", "ಹರಾಜು · Auctions", "ಮಾರಾಟ ಕೆ.ಜಿ. · Sold kg"], records.map((item) => [escapeHtml(auctioneerName(item.auctioneer)), rupees(item.average), item.gap === null ? "" : signed(item.gap), String(item.auctions), count(item.sold)])));
}

export function cardamomPricesHtml({ auctions, hub }: CardamomBuild) {
  return page("ಏಲಕ್ಕಿ ದರ ಇತಿಹಾಸ: 2015 ರಿಂದ ಪ್ರತಿ ಹರಾಜು · Cardamom price history: every auction since 2015",
    both({ kn: `${hub.years[0]} ರಿಂದ ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಪ್ರಕಟಿಸಿದ ${count(auctions.length)} ಹರಾಜುಗಳ ದರ, ಕೆ.ಜಿ.ಗೆ.`, en: `The price per kg at ${count(auctions.length)} auctions published by the Spices Board since ${hub.years[0]}.` })
    + `<h2>ವರ್ಷವಾರು ಏಲಕ್ಕಿ ದರ · Cardamom price by year</h2>${yearTable(hub.months, rupees)}<h2>ಇತ್ತೀಚಿನ ಹರಾಜುಗಳು · Latest auctions</h2>`
    + table(["ದಿನಾಂಕ · Date", "ಹರಾಜುದಾರ · Auctioneer", "ಸರಾಸರಿ ₹/ಕೆ.ಜಿ. · Average ₹/kg", "ಕನಿಷ್ಠ – ಗರಿಷ್ಠ · Range", "ಲಾಟ್ · Lots", "ಮಾರಾಟ ಕೆ.ಜಿ. · Sold kg"], auctionDays(auctions.slice(0, 200)).flatMap((day) => day.list).slice(0, 40).map((item) => [dated(item.date), escapeHtml(auctioneerName(item.auctioneer)), rupees(item.average), range(item.minimum, item.maximum), count(item.lots), count(item.sold)])));
}

/** What the price did after this month in past years, for any crop's sell-or-wait page. */
export function sellHtml({ months, today, title, note, format }: { months: [string, number][]; today: string; title: string; note: { kn: string; en: string }; format: (price: number) => string }) {
  const start = Number(today.slice(5, 7)), waits = [1, 2, 3, 4, 6] as const;
  const history = holdHistory(months.filter(([month]) => month < today.slice(0, 7)).map(([reporting_month, weighted_price]) => ({ reporting_month, weighted_price })), start, waits);
  const percent = (value: number | null) => value === null ? "—" : `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value)}%`;
  return `<h1>${title}</h1>${both(note)}<h2>${MONTH_NAMES_KN[start - 1]} ತಿಂಗಳಿನಿಂದ ಕಾದಿದ್ದರೆ · If you had waited from ${MONTH_NAMES_EN[start - 1]}</h2>`
    + table(["ಕಾದ ತಿಂಗಳು · Months waited", "ದರ ಏರಿದ ವರ್ಷ · Years it rose", "ಸಾಮಾನ್ಯ ಬದಲಾವಣೆ · Median change"], history.summaries.map((item) => [String(item.months), `${item.rose} / ${item.years}`, percent(item.median_percent)]))
    + `<h2>ವರ್ಷವಾರು · Year by year</h2>${table(["ಆರಂಭ · From", "ದರ · Price", ...waits.map((wait) => `${wait}`)], [...history.years].reverse().map((year) => [year.start_month, format(year.start_price), ...year.changes.map((change) => percent(change.percent))]))}`
    + both({ kn: "ಇದು ಹಿಂದಿನ ದಾಖಲೆ, ಮುನ್ಸೂಚನೆ ಅಥವಾ ಸಲಹೆ ಅಲ್ಲ.", en: "This is a record of past years, not a forecast or advice." });
}

export function cardamomSellHtml({ hub, today }: CardamomBuild) {
  return `<main class="static-page">${sellHtml({ months: hub.months.map(([month, price]) => [month, price]), today, format: rupees, title: "ಏಲಕ್ಕಿ: ಈಗ ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ? · Cardamom: sell now or wait?",
    note: { kn: "2015 ರಿಂದ ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಹರಾಜುಗಳ ತಿಂಗಳ ಸರಾಸರಿ ದರದ ಆಧಾರದಲ್ಲಿ.", en: "From the monthly average of the Spices Board's auctions since 2015, per kg." } })}${links()}${sources([CARDAMOM_SOURCES.auctions])}</main>`;
}

export function cardamomGuideHtml() {
  const { sizes, grades, production, ...guide } = CARDAMOM_GUIDE, two = (text: { kn: string; en: string }) => `${escapeHtml(text.kn)} · ${escapeHtml(text.en)}`;
  return `<main class="static-page"><h1>${two(guide.title)}</h1>${both(guide.intro)}${guideFigure(CARDAMOM_GUIDE_DATA.hero)}`
    + guide.sections.map((section, index) => `<h2>${two(section.heading)}</h2>${index === 1 ? guidePhotos(CARDAMOM_GUIDE_DATA).slice(1).map(guideFigure).join("") : ""}${section.points.map(both).join("")}${sources(section.sources)}`).join("")
    + `<h2>${two(sizes.heading)}</h2>${both(sizes.intro)}${table([two(sizes.columns.size), two(sizes.columns.alleppey), two(sizes.columns.coorg)], CARDAMOM_SIZES.map((row) => [two(row.label), row.alleppey, row.coorg]))}${sources([CARDAMOM_SOURCES.agmark])}`
    + `<h2>${two(grades.heading)}</h2>${both(grades.intro)}${table([two(grades.columns.limit), two(grades.columns.special), two(grades.columns.standard)], CARDAMOM_GRADES.map((row) => [two(row.label), row.special, row.standard]))}${sources([CARDAMOM_SOURCES.agmark])}`
    + `<h2>${two(production.heading)}</h2>${both(production.text)}${table([two(production.columns.state), two(production.columns.area), two(production.columns.tonnes)], CARDAMOM_PRODUCTION.map((row) => [two(row.state), count(row.hectares), count(row.tonnes)]))}${sources([CARDAMOM_SOURCES.dasd])}${links()}</main>`;
}

export const cardamomQuestions = (build: CardamomBuild) => cardamomFaq(build.auctions, build.hub.months);

/** "26 ಡಿಸೆಂಬರ್: ಕೆ.ಜಿ.ಗೆ ₹2,823." in front of the Kannada description, when the latest auction is recent. */
export function cardamomLead({ auctions, today }: CardamomBuild) {
  const latest = auctionDays(auctions.slice(0, 60))[0];
  return !latest || Date.parse(today) - Date.parse(latest.date) > 6 * 86_400_000 ? "" : `${Number(latest.date.slice(8))} ${MONTH_NAMES_KN[Number(latest.date.slice(5, 7)) - 1]}: ಕೆ.ಜಿ.ಗೆ ${rupees(latest.average)}. `;
}

import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { datasetJsonLd, MARKETS_SEO, marketSeo, SEO_PAGES, snippetFrom, VARIETY_SEARCH_NAMES, varietyNames, varietyRedirects, varietySeo, pepperTownSeo, webPageJsonLd, withSnippet, type SeoPage, type TownGrade } from "./src/services/seo-pages";
import { agmarknetVarietyName, apmcLabelMatches } from "./src/services/agmarknetVarieties";
import { COOPERATIVE_NAMES, COOPERATIVE_ORDER, MARKET_PLACES, marketPath, marketRedirects, sortByCatalogue, varietyForLabel, type MarketPlace } from "./src/services/markets";
import { VARIETIES, VARIETY_GROUPS, type GrowerVariety } from "./src/services/varieties";
import { PLACE_NAMES_KN } from "./src/services/places";
import type { CooperativeQuote } from "./src/services/cooperative";
import { FAQ_FILE, faqJsonLd, UPDATE_QUESTION, type FaqFile, type FaqItem } from "./src/services/faq";
import { ABOUT_FILE, type AboutEntry, type AboutFile } from "./src/services/about";
import { GRADE_NOTES, GUIDE_PATH, RASHI_CHALI_GUIDE, VARIETY_HUB_PATH, VARIETY_HUB_TEXT } from "./src/services/guides";
import { THEN_NOW_FILE, thenAndNowByVariety } from "./src/services/rateTrend";
import { addPrice, buildTownHistory, TOWN_HISTORY_DIR, townHistoryFile, type DailyPrices, type TownHistory } from "./src/services/townHistory";
import { FRESH_SEARCH_TOWNS, FRESH_VARIETY, freshTownText, isFreshRate, isFreshSearchTown } from "./src/services/freshArecanut";
import { freshestApmcRates, KRAMA_FRESH_DAYS, KRAMA_SOURCE, type ApmcRate, type ArrivalDays, type ArrivalDayRow } from "./src/services/apmcRates";

import { MONTH_NAMES_KN } from "../shared/dates";
import { CARDAMOM_FILE, CARDAMOM_GUIDE_PATH, CARDAMOM_PATH, cardamomRedirects } from "./src/services/cardamom";
import { cropOfPath } from "./src/services/crops";
import { latestQuotes, PEPPER_FILE, PEPPER_GUIDE_PATH, PEPPER_LISTED, PEPPER_PATH, PEPPER_PLACES, pepperRedirects, pepperTownPath, referenceOn } from "./src/services/pepper";
import { cardamomCompareHtml, cardamomFiles, cardamomGuideHtml, cardamomHubHtml, cardamomLead, cardamomPricesHtml, cardamomQuestions, cardamomSellHtml, loadCardamom, type CardamomBuild } from "./cardamom-build";
import { cropPagesFaq, GUIDE_FAQ } from "./src/services/cropFaq";
import { CARDAMOM_GUIDE_DATA, guidePhotoPath, guidePhotos, PEPPER_GUIDE_DATA, type CropGuideData } from "./src/services/cropGuides";
import { loadPepper, pepperFiles, pepperGuideHtml, pepperHubHtml, pepperLead, pepperPagesHtml, pepperQuestions, pepperTownHtml, pepperTownQuestions, type PepperBuild } from "./pepper-build";
import { linkableUrl } from "./src/services/sourceLinks";

/** A source as written into a built page: a link, unless it is a source the site does not link to (sourceLinks.ts). */
const sourceHtml = (source: { url: string; label: string }) => {
  const url = linkableUrl(source.url);
  return url ? `<a href="${url}" rel="noopener">${escapeHtml(source.label)}</a>` : escapeHtml(source.label);
};

/** Where the site is served. Link previews and the sitemap need absolute addresses. */
const DEFAULT_SITE_URL = "https://adikenaadi.com";

/** Public pages listed in the sitemap. Workspace and data-quality pages are private to each visitor or reviewer. */
const MARKET_PAGES = [MARKETS_SEO, ...MARKET_PLACES.map(marketSeo)];
const PEPPER_TOWN_PAGES = PEPPER_PLACES.map(pepperTownSeo);
const SITEMAP_PATHS = [...SEO_PAGES, ...MARKET_PAGES, ...PEPPER_TOWN_PAGES].filter((page) => !page.noindex).map((page) => page.path);
const PEPPER_ARCHIVE = "../data-platform/forecasting/daily_archive_black_pepper";
const CARDAMOM_ARCHIVE = "../data-platform/forecasting/daily_archive_cardamom";

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Styles for the HTML a page carries before its scripts run (shown for a moment on a slow phone, read by crawlers). */
// html[data-js] is set by public/theme-init.js before the body is read, so readers with scripts never see this copy.
const STATIC_STYLE = `<style>html[data-js] .static-page{display:none}.static-page{max-width:760px;margin:0 auto;padding:24px 16px;line-height:1.6}.static-page table{width:100%;border-collapse:collapse;margin:12px 0 20px}`
  + `.static-page th,.static-page td{text-align:left;padding:8px 6px;border-bottom:1px solid rgba(128,128,128,.3);font-size:14px}`
  + `.static-page nav ul{display:flex;flex-wrap:wrap;gap:4px 16px;margin:24px 0 0;padding:0;list-style:none;font-size:14px}</style>`;

/** A page's own link-preview picture, 1200 by 630 like the site's. */
type PageImage = { path: string; alt: string };

/**
 * index.html rewritten for one page: its own title, description, canonical address and link-preview text, and real
 * content inside the app's root: the page's heading and text (or the rates written for it), then links to every other
 * public page. Crawlers and checkers that do not run scripts read this; the app replaces it when it starts. The
 * markers let the built home page be rewritten for each other page.
 */
function pageHtml(html: string, siteUrl: string, page: SeoPage, linked: SeoPage[] = [], content = "", structured: object[] = [], image?: PageImage) {
  const url = `${siteUrl}${page.path}`;
  // One language per meta description keeps it near the 160 characters a results page shows; the title carries both.
  const description = page.kn.description;
  const links = [...SEO_PAGES, ...linked].filter((other) => other.path !== page.path)
    .map((other) => `<li><a href="${other.path}">${escapeHtml(other.label.kn)} · ${escapeHtml(other.label.en)}</a></li>`).join("");
  const terms = `<p id="data-terms">ದರಗಳು ಮೂಲ ಪ್ರಕಟಿಸಿದಂತೆಯೇ, ವರದಿ ದಿನಾಂಕದೊಂದಿಗೆ. ಎಲ್ಲ ಹಕ್ಕುಗಳನ್ನು ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ. Rates as published by each source, with dates; underlying quotations belong to their respective publishers. All rights reserved.</p>`;
  const nav = `${terms}<nav aria-label="ಪುಟಗಳು · Pages"><ul>${links}</ul></nav>`;
  const body = content
    ? content.replace(/<\/main>\s*$/, `${nav}</main>`)
    : `<main class="static-page"><h1>${escapeHtml(page.label.kn)} · ${escapeHtml(page.label.en)}</h1><p lang="kn">${escapeHtml(page.kn.description)}</p><p lang="en">${escapeHtml(page.en.description)}</p>${nav}</main>`;
  const meta = (pattern: RegExp, value: string) => { html = html.replace(pattern, (_match, start: string, end: string) => `${start}${escapeHtml(value)}${end}`); };
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(page.kn.title)}</title>`);
  meta(/(<meta name="description" content=")[^"]*(")/, description);
  meta(/(<meta property="og:title" content=")[^"]*(")/, page.kn.title);
  meta(/(<meta property="og:description" content=")[^"]*(")/, `${page.kn.description} ${page.en.description}`);
  meta(/(<meta property="og:url" content=")[^"]*(")/, url);
  meta(/(<link rel="canonical" href=")[^"]*(")/, url);
  // A page with its own photo is previewed by it in WhatsApp and search, not by the site's logo.
  if (image) {
    meta(/(<meta property="og:image" content=")[^"]*(")/, `${siteUrl}${image.path}`);
    meta(/(<meta property="og:image:alt" content=")[^"]*(")/, image.alt);
  }
  // The old no-script copy is no longer used: the same content now sits in the root, where every reader finds it.
  html = html.replace(/<!--seo-fallback-->|<noscript><main>[\s\S]*?<\/main><\/noscript>/, "");
  // Page-specific structured data (breadcrumbs, questions): data blocks, which the CSP does not run. "<" is escaped so
  // no text inside can close the script element.
  const data = structured.map((item) => `<script data-page-ld="" type="application/ld+json">${JSON.stringify(item).replace(/</g, "\\u003c")}</script>`).join("");
  html = html.replace(/<!--page-ld-->[\s\S]*?<!--\/page-ld-->|<\/head>/, (match) => `<!--page-ld-->${data}<!--/page-ld-->${match === "</head>" ? "</head>" : ""}`);
  const block = `<div id="root"><!--static-->${STATIC_STYLE}${body}<!--/static--></div>`;
  return html.replace(/<div id="root">(?:<!--static-->[\s\S]*?<!--\/static-->)?<\/div>/, () => block);
}

type Rate = { source: "mamcos" | "tss" | "tms"; branch: string; reporting_date: string; minimum_price: number | null; maximum_price: number | null; average_price: number | null };

/** Rates older than this are left out of the written pages; the live screen marks them as old instead. */
const STATIC_RATE_DAYS = 30;

/**
 * The latest published rate per branch for every variety, read from the public API when the site is built. A failure
 * leaves the pages without written prices rather than failing the build: the live screen still loads them.
 */
async function latestRates(apiUrl: string) {
  const rates = new Map<string, Rate[]>();
  const oldest = new Date(Date.now() - STATIC_RATE_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  for (const variety of VARIETIES) {
    const rows: Rate[] = [];
    // TMS too, so a variety page writes every cooperative its live page shows (its description names only these).
    for (const source of ["mamcos", "tss", "tms"] as const) for (const label of variety.labels[source] ?? []) {
      const response = await fetch(`${apiUrl}/cooperative/prices?${new URLSearchParams({ source, variety: label, commodity: "arecanut", limit: "10" })}`, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`${source} ${label}: HTTP ${response.status}`);
      const body = await response.json() as { latest_by_branch?: Omit<Rate, "source">[] };
      rows.push(...(body.latest_by_branch ?? []).filter((row) => row.average_price !== null && row.reporting_date >= oldest).map((row) => ({ ...row, source })));
    }
    if (rows.length) rates.set(variety.key, rows);
  }
  return rates;
}

const SOURCE_NAMES = { mamcos: "ಮ್ಯಾಮ್ಕೋಸ್ · MAMCOS", tss: "ಟಿಎಸ್‌ಎಸ್ · TSS", tms: "ಟಿಎಂಎಸ್ · TMS" };
/** Whole rupees: TMS publishes paise (₹41,797.17). */
const rupees = (value: number | null) => value === null ? "" : `₹${Math.round(value).toLocaleString("en-IN")}`;
const dayText = (date: string) => day(date);
const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const knFullDay = (date: string) => {
  const [year, month, d] = date.split("-").map(Number);
  return `${d} ${MONTH_NAMES_KN[month - 1]} ${year}`;
};
const bilingualDay = (date: string) => `${knFullDay(date)} · ${day(date)}`;

/** A table of rates: cooperative, branch, date, average and range, as the rates screen shows them once it loads. */
function rateTable(rows: Rate[]) {
  const body = rows.map((row) => {
    const place = PLACE_NAMES_KN[row.branch.toUpperCase()];
    // MAMCOS prints its branches in capitals; a reader searches for "Shivamogga".
    const branch = row.branch === row.branch.toUpperCase() ? row.branch.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) : row.branch;
    const range = row.minimum_price !== null && row.maximum_price !== null ? `${rupees(row.minimum_price)} – ${rupees(row.maximum_price)}` : "";
    return `<tr><td>${SOURCE_NAMES[row.source]}</td><td>${escapeHtml(place ? `${place} · ${branch}` : branch)}</td><td><time datetime="${row.reporting_date}">${bilingualDay(row.reporting_date)}</time></td><td>${rupees(row.average_price)}</td><td>${range}</td></tr>`;
  }).join("");
  return `<table><thead><tr><th>ಸಂಘ · Cooperative</th><th>ಶಾಖೆ · Branch</th><th>ದಿನಾಂಕ · Date</th><th>ಸರಾಸರಿ · Average</th><th>ಕನಿಷ್ಠ – ಗರಿಷ್ಠ · Range</th></tr></thead><tbody>${body}</tbody></table>`;
}

const HOME_LINKS = [
  [PEPPER_PATH, "ಇಂದಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ · Black pepper price today"], [CARDAMOM_PATH, "ಇಂದಿನ ಏಲಕ್ಕಿ ಧಾರಣೆ · Cardamom price today"], ["/sell-or-hold", "ಅಡಿಕೆ ಈಗ ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ? · Sell arecanut now or wait?"],
  [GUIDE_PATH, "ರಾಶಿ ಮತ್ತು ಚಾಲಿ ವ್ಯತ್ಯಾಸ · Rashi and Chali compared"], [PEPPER_GUIDE_PATH, "ಕಾಳುಮೆಣಸು ಕೊಯ್ಲು, ಒಣಗಿಸುವುದು · Harvesting and drying black pepper"], [CARDAMOM_GUIDE_PATH, "ಏಲಕ್ಕಿ ಕೊಯ್ಲು, ಒಣಗಿಸುವುದು · Harvesting and drying cardamom"],
] as const;

/** The home page: its heading and text, then the latest rates of the everyday varieties, each under its own heading. */
function homeHtml(page: SeoPage, rates: Map<string, Rate[]>) {
  const sections = VARIETIES.filter((variety) => variety.everyday && rates.has(variety.key)).map((variety) => {
    const name = varietyNames(variety);
    return `<h2><a href="${varietySeo(variety).path}">${escapeHtml(name.kn)} · ${escapeHtml(name.en)}</a></h2>${rateTable(rates.get(variety.key)!)}`;
  }).join("");
  return `<main class="static-page"><h1>${escapeHtml(page.label.kn)} · ${escapeHtml(page.label.en)}</h1>`
    + `<p lang="kn">${escapeHtml(page.kn.description)}</p><p lang="en">${escapeHtml(page.en.description)}</p>`
    + `${sections}<h2>ಇತರ ಬೆಳೆಗಳು ಮತ್ತು ಮಾರ್ಗದರ್ಶಿಗಳು · Other crops and guides</h2><ul>${HOME_LINKS.map(([path, label]) => `<li><a href="${path}">${label}</a></li>`).join("")}</ul>`
    + (sections ? `<p>ದರಗಳು ಮೂಲ ಪ್ರಕಟಿಸಿದಂತೆಯೇ, ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ. Rates as each cooperative publishes them, per quintal.</p>` : "") + `</main>`;
}

/** `short` is the Kannada variety name a search snippet quotes; empty when there is no established one to quote. */
type PlaceRate = { source: string; name: string; short: string; date: string; price: number | null; minimum: number | null; maximum: number | null; key?: string };

/**
 * Each town's latest rates from every source it has, read from the public API when the site is built. A town whose
 * rates cannot be read is written without them; the live page still loads them.
 */
async function placeRates(apiUrl: string, place: MarketPlace) {
  const oldest = new Date(Date.now() - STATIC_RATE_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const rows: PlaceRate[] = [];
  for (const source of COOPERATIVE_ORDER) {
    const branch = place.branches[source];
    if (!branch) continue;
    const response = await fetch(`${apiUrl}/cooperative/branch-latest?${new URLSearchParams({ source, branch })}`, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`${source} ${branch}: HTTP ${response.status}`);
    const body = await response.json() as { data: CooperativeQuote[] };
    for (const row of sortByCatalogue(source, body.data.filter((item) => item.reporting_date >= oldest))) {
      const variety = varietyForLabel(source, row.variety);
      rows.push({ source: `${COOPERATIVE_NAMES[source].kn} · ${COOPERATIVE_NAMES[source].en}`, name: source === "tumcos" ? "ಅಡಿಕೆ · Arecanut" : variety ? `${variety.kn} · ${variety.en}` : row.variety,
        short: source === "tumcos" ? "ಅಡಿಕೆ" : variety?.kn ?? "", date: row.reporting_date, price: row.average_price, minimum: row.minimum_price, maximum: row.maximum_price,
        key: source === "tumcos" ? undefined : variety?.key });
    }
  }
  const apmcId = place.apmc ? await marketId(apiUrl, place.apmc) : null;
  if (place.apmc && apmcId) {
    const response = await fetch(`${apiUrl}/prices?${new URLSearchParams({ market_id: apmcId, from: oldest, limit: "200", include_count: "false" })}`, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`APMC ${place.apmc}: HTTP ${response.status}`);
    const body = await response.json() as { data: { id: string; market_name: string; variety_name: string; grade?: string | null; reporting_date: string; modal_price: number; minimum_price: number; maximum_price: number }[] };
    const seen = new Set<string>();
    const latest: ApmcRate[] = [];
    for (const row of body.data) {
      const key = `${row.variety_name}|${row.grade ?? ""}`;
      if (row.market_name !== place.apmc || seen.has(key)) continue;
      seen.add(key);
      latest.push({ ...row, grade: row.grade ?? null });
    }
    // KRAMA's newer report of a variety stands in for AGMARKNET's, as on the live page; without it the page keeps AGMARKNET's.
    let krama: ArrivalDayRow[] = [];
    try {
      const kramaFrom = new Date(Date.now() - (KRAMA_FRESH_DAYS - 1) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const params = new URLSearchParams({ market: place.apmc, from: kramaFrom, to: new Date().toISOString().slice(0, 10), source: KRAMA_SOURCE });
      const reply = await fetch(`${apiUrl}/supply/arrival-days?${params}`, { signal: AbortSignal.timeout(20_000) });
      if (reply.ok) krama = ((await reply.json()) as ArrivalDays).rows ?? [];
    } catch { /* AGMARKNET's rates stand */ }
    for (const row of freshestApmcRates(latest, krama, place.apmc)) {
      const short = apmcSnippetName(row.variety_name);
      const enName = row.grade ? `${row.variety_name} (${row.grade})` : row.variety_name;
      rows.push({ source: row.via ? "ಎಪಿಎಂಸಿ · APMC (KRAMA)" : "ಎಪಿಎಂಸಿ · APMC", name: short ? `${short} · ${enName}` : enName, short,
        date: row.reporting_date, price: row.modal_price, minimum: row.minimum_price, maximum: row.maximum_price });
    }
  }
  return rows;
}

/**
 * AGMARKNET market ids by name, read once per build. Town lookups go by market id, which the database answers from
 * its (market, date) index; a text search (q=) scans every price row and, once per town and page, used up D1's free
 * daily read allowance (14 Nov 2026).
 */
let marketIds: Promise<Map<string, string>> | null = null;
function marketId(apiUrl: string, name: string) {
  marketIds ??= fetch(`${apiUrl}/markets`, { signal: AbortSignal.timeout(20_000) })
    .then(async (response) => {
      if (!response.ok) throw new Error(`markets: HTTP ${response.status}`);
      const body = await response.json() as { data: { id: string; name: string }[] };
      return new Map(body.data.map((market) => [market.name, market.id]));
    });
  return marketIds.then((ids) => ids.get(name) ?? null);
}

/** Months of a town's APMC history written into its page as a month-by-month table; the years are summarised below it. */
const STATIC_HISTORY_MONTHS = 12;
type PlaceHistory = { varieties: string[]; months: { month: string; prices: (number | null)[] }[] };

/**
 * The committed AGMARKNET daily archive (data-platform/forecasting/daily_archive: a file a month from 2014, topped up
 * each month by the long-history workflow): every town APMC's raw daily modal prices, and the archive's last month.
 * Null when the archive is not in the checkout; the town pages then read the last year from the API instead.
 */
function readArchive(dir: string, markets: Set<string>): { prices: Map<string, DailyPrices>; last: string } | null {
  let files: string[];
  try { files = readdirSync(dir).filter((name) => /^\d{4}-\d{2}\.csv\.gz$/.test(name)).sort(); } catch { return null; }
  if (!files.length) return null;
  const prices = new Map<string, DailyPrices>();
  for (const file of files) {
    const [header, ...lines] = gunzipSync(readFileSync(resolve(dir, file))).toString("utf8").split("\n");
    const columns = header.split(",");
    const [date, market, variety, modal, status] = ["reporting_date", "market", "variety", "modal_price", "status"].map((name) => columns.indexOf(name));
    for (const line of lines) {
      // The archive quotes nothing; a line that does not split into its columns is left out rather than misread.
      const cells = line.split(",");
      if (cells.length !== columns.length || cells[status] !== "validated" || !markets.has(cells[market])) continue;
      const own = prices.get(cells[market]) ?? new Map<string, Map<string, number[]>>();
      prices.set(cells[market], own);
      addPrice(own, cells[variety], cells[date].slice(0, 7), Number(cells[modal]));
    }
  }
  return { prices, last: files.at(-1)!.slice(0, 7) };
}

/** This year beside last year for every grade, from each town's APMC reports (components/ThenNow.tsx). */
const arecanutYearly = (towns: { slug: string; prices: DailyPrices }[]) => thenAndNowByVariety(towns, VARIETIES.map((variety) => variety.key), apmcLabelMatches);

/** A town APMC's raw daily modal prices from `from` on, read from the API (published, verified prices only). */
async function recentApmcPrices(apiUrl: string, place: MarketPlace, from: string): Promise<DailyPrices> {
  const prices: DailyPrices = new Map();
  const id = place.apmc ? await marketId(apiUrl, place.apmc) : null;
  if (!place.apmc || !id) return prices;
  let cursor: string | null = null;
  for (let page = 0; page < 5; page += 1) {
    const params = new URLSearchParams({ market_id: id, from, limit: "1000", include_count: "false" });
    if (cursor) params.set("cursor", cursor);
    const response = await fetch(`${apiUrl}/prices?${params}`, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`APMC history ${place.apmc}: HTTP ${response.status}`);
    const body = await response.json() as { data: { market_name: string; variety_name: string; reporting_date: string; modal_price: number | null }[]; next_cursor?: string | null; has_more?: boolean };
    for (const row of body.data) if (row.market_name === place.apmc && row.modal_price !== null) addPrice(prices, row.variety_name, row.reporting_date.slice(0, 7), row.modal_price);
    if (!body.has_more || !body.next_cursor) break;
    cursor = body.next_cursor;
  }
  return prices;
}

/** The archive's months before `from`, then the API's from `from` on (the archive's last month may be part of a month). */
function joinPrices(archived: DailyPrices | undefined, recent: DailyPrices, from: string): DailyPrices {
  const joined: DailyPrices = new Map();
  for (const [variety, months] of archived ?? []) for (const [month, values] of months) if (month < from.slice(0, 7)) values.forEach((value) => addPrice(joined, variety, month, value));
  for (const [variety, months] of recent) for (const [month, values] of months) values.forEach((value) => addPrice(joined, variety, month, value));
  return joined;
}

/** The last twelve months of a town's history as the month-by-month table its page carries. */
function lastYearTable(history: TownHistory): PlaceHistory | null {
  const now = new Date();
  const cutoff = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (STATIC_HISTORY_MONTHS - 1), 1)).toISOString().slice(0, 7);
  const months = [...new Set(history.varieties.flatMap((variety) => variety.months.map(([month]) => month)))].filter((month) => month >= cutoff).sort().reverse();
  if (months.length < 2) return null;
  return { varieties: history.varieties.map((variety) => variety.name), months: months.map((month) => ({ month,
    prices: history.varieties.map((variety) => variety.months.find(([key]) => key === month)?.[1] ?? null) })) };
}

const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

function historyHtml(place: MarketPlace, history: PlaceHistory) {
  const head = history.varieties.map((name) => `<th>${escapeHtml(name)}</th>`).join("");
  const body = history.months.map((row) => `<tr><td><time datetime="${row.month}">${monthLabel(row.month)}</time></td>${row.prices.map((price) => `<td>${price === null ? "—" : rupees(price)}</td>`).join("")}</tr>`).join("");
  return `<h2>${escapeHtml(place.kn)} ಎಪಿಎಂಸಿ: ಕಳೆದ ${STATIC_HISTORY_MONTHS} ತಿಂಗಳ ಧಾರಣೆ · ${escapeHtml(place.en)} APMC: last ${STATIC_HISTORY_MONTHS} months</h2>`
    + `<p>ಪ್ರತಿ ತಿಂಗಳ ದೈನಂದಿನ ಮಾದರಿ ದರಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ, ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ (AGMARKNET). Median of each month's daily modal prices, per quintal (AGMARKNET).</p>`
    + `<table><thead><tr><th>ತಿಂಗಳು · Month</th>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

/** Every year of a town's APMC history: the year's median modal price per variety, newest year first. */
function yearsHtml(place: MarketPlace, history: TownHistory) {
  const years = [...new Set(history.varieties.flatMap((variety) => variety.years.map(([year]) => year)))].sort((a, b) => b - a);
  if (years.length < 2) return "";
  const span = `${years.at(-1)}–${years[0]}`;
  const head = history.varieties.map((variety) => `<th>${escapeHtml(variety.name)}</th>`).join("");
  const body = years.map((year) => `<tr><td>${year}</td>${history.varieties.map((variety) => {
    const price = variety.years.find(([key]) => key === year)?.[1];
    return `<td>${price === undefined ? "—" : rupees(price)}</td>`;
  }).join("")}</tr>`).join("");
  return `<h2>${escapeHtml(place.kn)} ಎಪಿಎಂಸಿ: ವರ್ಷವಾರು ಧಾರಣೆ, ${span} · ${escapeHtml(place.en)} APMC: year by year, ${span}</h2>`
    + `<p>ಪ್ರತಿ ವರ್ಷದ ದೈನಂದಿನ ಮಾದರಿ ದರಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ, ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ (AGMARKNET); ಈ ವರ್ಷದ್ದು ಇಲ್ಲಿಯವರೆಗಿನದು. `
    + `Median of each year's daily modal prices, per quintal (AGMARKNET); this year's is so far.</p>`
    + `<table><thead><tr><th>ವರ್ಷ · Year</th>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

/** The fresh-nut section of a town searched for it, as the live page shows it. Empty for every other town. */
function freshHtml(place: MarketPlace, fresh: Rate[]) {
  if (!fresh.length) return "";
  const { title, lead, note } = freshTownText(place);
  return `<h2>${escapeHtml(title.kn)} · ${escapeHtml(title.en)}</h2><p lang="kn">${escapeHtml(lead.kn)}</p><p lang="en">${escapeHtml(lead.en)}</p>${rateTable(fresh)}`
    + `<p lang="kn">${escapeHtml(note.kn)}</p><p lang="en">${escapeHtml(note.en)}</p>`
    + `<p><a href="${varietySeo(FRESH_VARIETY).path}">ಹಸಿ ಅಡಿಕೆ ಧಾರಣೆ, ಶಾಖೆವಾರು · Hasi adike rate by branch</a></p>`;
}

/** A town's rates as plain HTML, the same rows the town page shows once it loads. */
function placeHtml(place: MarketPlace, rows: PlaceRate[], history: TownHistory | null = null, about: AboutEntry | null = null, fresh: Rate[] = []) {
  const lastYear = history ? lastYearTable(history) : null;
  const newest = rows.length ? newestOf(rows.map((row) => row.date)) : "";
  const body = rows.map((row) => `<tr><td>${escapeHtml(row.source)}</td><td>${escapeHtml(row.name)}</td><td><time datetime="${row.date}">${bilingualDay(row.date)}</time></td><td>${rupees(row.price)}</td><td>${row.minimum !== null && row.maximum !== null ? `${rupees(row.minimum)} – ${rupees(row.maximum)}` : ""}</td></tr>`).join("");
  return `<main class="static-page">`
    // The older spelling too ("Shimoga"), which AGMARKNET and many searches still use.
    + `<h1>${escapeHtml(place.kn)} ಅಡಿಕೆ ಧಾರಣೆ · ${escapeHtml(place.en)}${place.alias ? ` (${escapeHtml(place.alias)})` : ""} arecanut rates</h1>`
    + `<p>${escapeHtml(place.district.kn)} ಜಿಲ್ಲೆ · ${escapeHtml(place.district.en)} district. ಇತ್ತೀಚಿನ ವರದಿಯಾದ ದರಗಳು, ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ. Latest reported rates, per quintal.</p>`
    + (newest ? `<p>ಇತ್ತೀಚಿನ ವರದಿ · Latest reported: <time datetime="${newest}">${bilingualDay(newest)}</time>.</p>` : "")
    + `<table><thead><tr><th>ಮೂಲ · Source</th><th>ತಳಿ · Variety</th><th>ದಿನಾಂಕ · Date</th><th>ದರ · Rate</th><th>ಕನಿಷ್ಠ – ಗರಿಷ್ಠ · Range</th></tr></thead><tbody>${body}</tbody></table>`
    + `<p>ದರಗಳು ಮೂಲ ಪ್ರಕಟಿಸಿದಂತೆ; ಮೂಲಗಳನ್ನು ಒಟ್ಟುಗೂಡಿಸಿಲ್ಲ. Rates as each source publishes them; sources are never combined.</p>`
    + freshHtml(place, fresh)
    + (about ? aboutHtml(about) : "") + (lastYear ? historyHtml(place, lastYear) : "") + (history ? yearsHtml(place, history) : "") + `</main>`;
}

/* ---------- "today's rates" questions, sitemap dates and breadcrumbs ---------- */

/**
 * The town list as plain HTML: a heading per district and a link per town under its Kannada and English names (and
 * an older spelling such as Tumkur), so a crawler reads the list as the app groups it, not as one flat run of links.
 */
function marketsHtml() {
  const districts = [...new Map(MARKET_PLACES.map((place) => [place.district.en, place.district])).values()];
  return `<main class="static-page"><h1>${escapeHtml(MARKETS_SEO.label.kn)} · ${escapeHtml(MARKETS_SEO.label.en)}</h1>`
    + `<p lang="kn">${escapeHtml(MARKETS_SEO.kn.description)}</p><p lang="en">${escapeHtml(MARKETS_SEO.en.description)}</p>`
    + districts.map((district) => `<h2>${escapeHtml(district.kn)} ಜಿಲ್ಲೆ · ${escapeHtml(district.en)} district</h2><ul>`
      + MARKET_PLACES.filter((place) => place.district.en === district.en).map((place) => `<li><a href="${marketPath(place.slug)}">`
        + `${escapeHtml(place.kn)} · ${escapeHtml(place.en)}${place.alias ? ` (${escapeHtml(place.alias)})` : ""}</a></li>`).join("") + `</ul>`).join("")
    + `</main>`;
}

/** Answers quote whole rupees; TMS publishes paise (₹41,797.17), which reads oddly in a sentence. */
const whole = (value: number | null) => rupees(value === null ? null : Math.round(value));
const newestOf = (dates: string[]) => dates.reduce((a, b) => (b > a ? b : a), "");
const knDay = (date: string) => { const [, month, d] = date.split("-").map(Number); return `${d} ${MONTH_NAMES_KN[month - 1]}`; };
const branchNames = (branch: string) => {
  const en = branch === branch.toUpperCase() ? branch.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) : branch;
  return { kn: PLACE_NAMES_KN[branch.toUpperCase()] ?? en, en };
};

/**
 * "What is today's <source> <variety> rate?", answered from that source's newest report day: one branch's average, or
 * the range across its branches with the highest named. Null when the source has no rate for the variety.
 */
function sourceRateItem(variety: GrowerVariety, source: Rate["source"], rates: Rate[]): FaqItem | null {
  const rows = rates.filter((row) => row.source === source && row.average_price !== null);
  if (!rows.length) return null;
  const date = newestOf(rows.map((row) => row.reporting_date));
  const day = rows.filter((row) => row.reporting_date === date).sort((a, b) => b.average_price! - a.average_price!);
  const src = COOPERATIVE_NAMES[source], top = day[0], low = day.at(-1)!, top_ = branchNames(top.branch);
  const one = day.length === 1 || Math.round(top.average_price!) === Math.round(low.average_price!);
  return {
    q: { kn: `ಇಂದಿನ ${src.kn} ${variety.kn} ಧಾರಣೆ ಎಷ್ಟು?`, en: `What is today's ${src.en} ${variety.en} rate?` },
    a: one ? {
      kn: `${src.kn} ${top_.kn} ಶಾಖೆಯಲ್ಲಿ ${variety.kn} ಸರಾಸರಿ ದರ ${whole(top.average_price)}, ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ. ವರದಿ ದಿನಾಂಕ: ${knDay(date)}.`,
      en: `${src.en} ${top_.en}: ${variety.en} averaged ${whole(top.average_price)} per quintal in the ${dayText(date)} report.`,
    } : {
      kn: `${src.kn} ${variety.kn}: ${day.length} ಶಾಖೆಗಳ ಸರಾಸರಿ ದರ ${whole(low.average_price)} ರಿಂದ ${whole(top.average_price)}, ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ. ಅತಿ ಹೆಚ್ಚು: ${top_.kn} ${whole(top.average_price)}. ವರದಿ ದಿನಾಂಕ: ${knDay(date)}.`,
      en: `${src.en} ${variety.en}: branch averages from ${whole(low.average_price)} to ${whole(top.average_price)} per quintal across ${day.length} branches in the ${dayText(date)} report; highest at ${top_.en}.`,
    },
  };
}

/** Home page questions: the latest MAMCOS and TSS Rashi and Chali rates, from the rates written into the page. */
function homeFaq(rates: Map<string, Rate[]>): FaqItem[] {
  const items: FaqItem[] = [];
  for (const variety of VARIETIES.filter((item) => item.key === "rashi" || item.key === "chali")) {
    for (const source of ["mamcos", "tss"] as const) {
      const item = sourceRateItem(variety, source, rates.get(variety.key) ?? []);
      if (item) items.push(item);
    }
  }
  return items.length ? [...items, UPDATE_QUESTION] : [];
}

/** "What is today's hasi adike rate in <town>?": that none is published there, and the nearest that is, with its dates. */
function freshTownItem(place: MarketPlace, fresh: Rate[]): FaqItem[] {
  if (!fresh.length) return [];
  const part = (row: Rate, language: "kn" | "en") => `${COOPERATIVE_NAMES[row.source][language]} ${branchNames(row.branch)[language]} ${whole(row.average_price)} (${language === "kn" ? knDay(row.reporting_date) : dayText(row.reporting_date)})`;
  return [{
    q: { kn: `${place.kn} ಇಂದಿನ ಹಸಿ ಅಡಿಕೆ ರೇಟ್ ಎಷ್ಟು?`, en: `What is today's hasi adike (fresh arecanut) rate in ${place.en}?` },
    a: {
      kn: `${place.kn} ಹಸಿ ಅಡಿಕೆಗೆ ನಮ್ಮ ಮೂಲಗಳು ಪ್ರತ್ಯೇಕ ದರ ಪ್ರಕಟಿಸುವುದಿಲ್ಲ. ಹೋಲಿಕೆಗೆ ಶಿರಸಿ ಭಾಗದ ಸರಾಸರಿ ದರ: ${fresh.map((row) => part(row, "kn")).join("; ")}. ಹಸಿ ತೂಕದ ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ.`,
      en: `Our sources publish no separate fresh-nut rate for ${place.en}. For comparison, averages around Sirsi: ${fresh.map((row) => part(row, "en")).join("; ")}. Per quintal of fresh weight.`,
    },
  }];
}

/** A town's questions: one per variety it reports (up to three), answered with each source's latest rate and date. */
function townFaq(place: MarketPlace, rows: PlaceRate[], fresh: Rate[] = []): FaqItem[] {
  const groups = new Map<string, PlaceRate[]>();
  for (const row of rows) if (row.short && row.price !== null) groups.set(row.short, [...(groups.get(row.short) ?? []), row]);
  const items = [...groups].slice(0, 3).map(([short, group]): FaqItem => {
    const en = group[0].name.split(" · ")[1] ?? group[0].name.replace(/\s*\(.*\)$/, "");
    const apmc = group.some((row) => row.source.startsWith("ಎಪಿಎಂಸಿ"));
    const part = (row: PlaceRate, language: 0 | 1) => `${row.source.split(" · ")[language]} ${whole(row.price)} (${language ? dayText(row.date) : knDay(row.date)})`;
    return {
      q: { kn: `${place.kn} ಇಂದಿನ ${short} ಧಾರಣೆ ಎಷ್ಟು?`, en: `What is today's ${en} rate in ${place.en}?` },
      a: {
        kn: `${group.map((row) => part(row, 0)).join("; ")}. ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್ ದರ${apmc ? "; ಎಪಿಎಂಸಿಯದು ಮಾದರಿ ದರ" : ""}.`,
        en: `${group.map((row) => part(row, 1)).join("; ")}. Per quintal${apmc ? "; the APMC figure is the modal rate" : ""}.`,
      },
    };
  });
  const asked = [...freshTownItem(place, fresh), ...items];
  return asked.length ? [...asked, UPDATE_QUESTION] : [];
}

/** The questions as plain text in the page, for readers without scripts; the app shows them in a collapsed section. */
function faqHtml(items: FaqItem[]) {
  return `<h2>ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳು · Common questions</h2>` + items.map((item) =>
    `<h3>${escapeHtml(item.q.kn)}</h3><p lang="kn">${escapeHtml(item.a.kn)}</p><p lang="en"><strong>${escapeHtml(item.q.en)}</strong> ${escapeHtml(item.a.en)}</p>`).join("");
}

/** schema.org BreadcrumbList: ಅಡಿಕೆ ನಾಡಿ › … › this page. */
/** A harvest guide's head: its photo for link previews, and schema.org Article data naming the photo and the publisher. */
function guideHead(siteUrl: string, page: SeoPage, guide: CropGuideData) {
  const image = cropImage(guide);
  return { image, article: articleJsonLd(siteUrl, page, `${guide.title.kn} · ${guide.title.en}`, [image.path, ...guidePhotos(guide).map((photo) => guidePhotoPath(photo.file))]) };
}
/** A crop's photo, which previews every one of its pages when a link is shared. */
const cropImage = (guide: CropGuideData): PageImage => ({ path: guidePhotoPath(guide.hero.file, ".jpg"), alt: `${guide.hero.alt.kn} · ${guide.hero.alt.en}` });
function articleJsonLd(siteUrl: string, page: SeoPage, headline: string, images: string[]) {
  const publisher = { "@type": "Organization", name: "ಅಡಿಕೆ ನಾಡಿ · Adike Naadi", url: `${siteUrl}/` };
  return { "@context": "https://schema.org", "@type": "Article", headline, description: page.kn.description, image: images.map((path) => `${siteUrl}${path}`), inLanguage: ["kn", "en"],
    mainEntityOfPage: `${siteUrl}${page.path}`, dateModified: GUIDES_REVIEWED, author: publisher, publisher };
}
/** The day the guides' facts were last read against their sources. */
const GUIDES_REVIEWED = "2026-12-28";

function breadcrumbs(siteUrl: string, trail: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [["ಅಡಿಕೆ ನಾಡಿ", "/"], ...trail].map(([name, path], index) => ({ "@type": "ListItem", position: index + 1, name, item: `${siteUrl}${path === "/" ? "/" : path}` })),
  };
}

/**
 * The Kannada name a search snippet gives an APMC variety label, or "" to leave it out. Dakshina Kannada APMCs report
 * "New Variety" and "Old Variety", which growers and papers there call ಹೊಸ ಅಡಿಕೆ and ಹಳೆ ಅಡಿಕೆ.
 */
function apmcSnippetName(label: string) {
  const local: Record<string, string> = { "New Variety": "ಹೊಸ ಅಡಿಕೆ", "Old Variety": "ಹಳೆ ಅಡಿಕೆ" };
  const kn = local[label] ?? agmarknetVarietyName(label, "kn");
  return kn !== label ? kn : "";
}

/* ---------- "about this town / grade" text, the variety hub and the Rashi and Chali guide ---------- */

type RecentMarket = { market: string; last_date: string | null; last_quintals: number | null; week_quintals: number; week_days: number; usual_quintals: number | null };
type Recent = { week: { from: string; to: string }; markets: RecentMarket[] };

/** Each APMC's arrivals over the last report week (KRAMA), read once per build; a failure leaves the sentence out. */
async function recentArrivals(apiUrl: string): Promise<Recent | null> {
  const response = await fetch(`${apiUrl}/supply/arrivals/recent`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`recent arrivals: HTTP ${response.status}`);
  const body = await response.json() as Recent;
  return body.week && Array.isArray(body.markets) ? body : null;
}

const quintals = (value: number) => Math.round(value).toLocaleString("en-IN");
const knList = (items: string[]) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ಮತ್ತು ${items.at(-1)}`;
const enList = (items: string[]) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/**
 * A town's "about" text, only from facts the build reads: which sources the page carries and what kind of rate each
 * publishes, the grades reported there recently, and the APMC's arrivals over the last report week.
 */
function townAbout(place: MarketPlace, rows: PlaceRate[], recent: Recent | null): AboutEntry {
  const kinds: { kn: string; en: string }[] = [];
  const branch = (name: string) => branchNames(name);
  if (place.branches.mamcos) kinds.push({ kn: `ಮ್ಯಾಮ್ಕೋಸ್ ${branch(place.branches.mamcos).kn} ಶಾಖೆಯ ಸರಾಸರಿ ದರ`, en: `the MAMCOS ${branch(place.branches.mamcos).en} branch average` });
  if (place.branches.tss) kinds.push({ kn: `ಟಿಎಸ್‌ಎಸ್ ${branch(place.branches.tss).kn} ಟೆಂಡರ್ ಸರಾಸರಿ ದರ`, en: `the TSS ${branch(place.branches.tss).en} tender average` });
  if (place.branches.tms) kinds.push({ kn: "ಟಿಎಂಎಸ್ ಟೆಂಡರ್ ಸರಾಸರಿ ದರ", en: "the TMS tender average" });
  if (place.branches.tumcos) kinds.push({ kn: "ಟಮ್ಕೋಸ್ ಸರಾಸರಿ ದರ (ತಳಿ ತಿಳಿಸುವುದಿಲ್ಲ)", en: "the TUMCOS average (variety not stated)" });
  if (place.apmc) {
    const viaKrama = rows.some((row) => row.source.includes("KRAMA"));
    kinds.push({ kn: `${place.kn} ಎಪಿಎಂಸಿಯ ಮಾದರಿ ದರ (AGMARKNET${viaKrama ? " ಮತ್ತು KRAMA" : ""})`,
      en: `the ${place.apmc} modal price (AGMARKNET${viaKrama ? ", and KRAMA where its report is newer" : ""})` });
  }
  const names = place.alias ? { kn: `; ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ${place.en} ಅಥವಾ ${place.alias}`, en: `, also spelt ${place.alias}` } : { kn: "", en: "" };
  const paragraphs: { kn: string; en: string }[] = [{
    kn: `${place.kn} (${place.district.kn} ಜಿಲ್ಲೆ${names.kn}) ಅಡಿಕೆ ಧಾರಣೆಗೆ ಈ ಪುಟದ ಮೂಲಗಳು: ${knList(kinds.map((kind) => kind.kn))}.${kinds.length > 1 ? " ಇವು ಬೇರೆ ಬೇರೆ ಬಗೆಯ ದರಗಳು, ಆದ್ದರಿಂದ ಪಕ್ಕಪಕ್ಕ ತೋರಿಸಲಾಗಿದೆ, ಒಟ್ಟುಗೂಡಿಸಿಲ್ಲ." : ""}`,
    en: `${place.en} (${place.district.en} district${names.en}): this page carries ${enList(kinds.map((kind) => kind.en))}.${kinds.length > 1 ? " These are different kinds of rate, so they are shown side by side, never combined." : ""}`,
  }];
  const grades = [...new Map(rows.filter((row) => row.short).map((row) => [row.short, row.name.split(" · ")[1] ?? row.name.replace(/\s*\(.*\)$/, "")])).entries()].slice(0, 8);
  if (grades.length) paragraphs.push({
    kn: `ಇಲ್ಲಿ ಇತ್ತೀಚೆಗೆ ವರದಿಯಾದ ತಳಿಗಳು: ${grades.map(([kn]) => kn).join(", ")}.`,
    en: `Grades reported here recently: ${grades.map(([, en]) => en).join(", ")}.`,
  });
  const market = place.apmc ? recent?.markets.find((item) => item.market === place.apmc) : undefined;
  if (recent && market && market.week_quintals > 0) {
    const span = { kn: `${knDay(recent.week.from)}–${knDay(recent.week.to)}`, en: `${dayText(recent.week.from)} to ${dayText(recent.week.to)}` };
    const usual = market.usual_quintals ? { kn: ` ಸಾಮಾನ್ಯ ವರದಿ ದಿನದಲ್ಲಿ ಸುಮಾರು ${quintals(market.usual_quintals)} ಕ್ವಿಂಟಾಲ್ ಬರುತ್ತದೆ.`, en: ` A usual report day brings about ${quintals(market.usual_quintals)} quintals.` } : { kn: "", en: "" };
    paragraphs.push({
      kn: `ಕೃಷಿ ಮಾರಾಟ ಇಲಾಖೆಯ KRAMA ವರದಿಯಂತೆ ${span.kn} ನಡುವೆ ${market.week_days} ವರದಿ ದಿನಗಳಲ್ಲಿ ${place.kn} ಎಪಿಎಂಸಿಗೆ ${quintals(market.week_quintals)} ಕ್ವಿಂಟಾಲ್ ಅಡಿಕೆ ಬಂದಿದೆ.${usual.kn}`,
      en: `KRAMA (Karnataka's agricultural marketing department) reports ${quintals(market.week_quintals)} quintals of arecanut arriving at ${place.apmc} over ${market.week_days} report days, ${span.en}.${usual.en}`,
    });
  }
  const hasFreshRow = rows.some(isFreshRate);
  // A town searched for fresh nuts has a section of its own for them (freshHtml), so it needs no pointer here.
  if (rows.length && !hasFreshRow && !isFreshSearchTown(place)) {
    paragraphs.push({
      kn: `ಈ ಪುಟದ ಮೂಲಗಳು ಇಲ್ಲಿ ಒಣ ಅಡಿಕೆ ದರ್ಜೆಗಳನ್ನು ಪ್ರಕಟಿಸಿವೆ; ಒಣಗಿಸದ ಹಸಿ ಅಡಿಕೆ (Hasi adike) ಟೆಂಡರ್ ದರಗಳಿಗೆ ಹಸಿ ಅಡಿಕೆ ಪುಟ ನೋಡಿ.`,
      en: `Sources on this page published dried grades here; cooperative undried (Hasi adike / raw arecanut) tender rates are on the Hasi adike page.`,
    });
  }
  const links = [
    ...[...new Set(rows.map((row) => row.key).filter((key): key is string => !!key))].slice(0, 7)
      .map((key) => VARIETIES.find((variety) => variety.key === key)!).map((variety) => ({ path: varietySeo(variety).path, label: { kn: `${variety.kn} ಧಾರಣೆ`, en: `${variety.en} rate` } })),
    ...PEPPER_LISTED.filter((item) => item.market === place.apmc).map((item) => ({ path: pepperTownPath(item.slug), label: { kn: `${item.kn} ಕಾಳುಮೆಣಸು ಧಾರಣೆ`, en: `${item.en} black pepper price` } })),
    ...(rows.length && !hasFreshRow ? [{ path: "/variety/fresh-green", label: { kn: "ಹಸಿರು / ಹಸಿ ಅಡಿಕೆ ಧಾರಣೆ", en: "Hasi adike (fresh green) rate" } }] : []),
  ];
  return { title: { kn: `${place.kn} ಮಾರುಕಟ್ಟೆ ಬಗ್ಗೆ`, en: `About ${place.en}'s market` }, paragraphs, links };
}

/** The grades a town's written page shows, once each, in table order: the names its search description may use. */
function townGrades(rows: PlaceRate[]): TownGrade[] {
  // TUMCOS does not state a variety ("ಅಡಿಕೆ"), so it names no grade.
  const named = rows.filter((row) => row.short && row.short !== "ಅಡಿಕೆ");
  return [...new Map(named.map((row) => [row.short, { kn: row.short, en: row.name.split(" · ")[1] ?? row.name.replace(/\s*\(.*\)$/, "") }])).values()];
}

/** The towns whose page carries a cooperative branch, by source and branch name. */
const townOf = (source: Rate["source"], branch: string) => MARKET_PLACES.find((place) => place.branches[source]?.toUpperCase() === branch.toUpperCase());

/** A grade's "about" text: what its sources say it is (if any describe it), and who publishes its rate under which label. */
function varietyAbout(variety: GrowerVariety, rows: Rate[]): AboutEntry {
  const note = GRADE_NOTES[variety.key];
  const paragraphs: { kn: string; en: string }[] = note ? [note.text] : variety.note ? [variety.note] : [];
  const sources = (["mamcos", "tss", "tms"] as const).filter((source) => variety.labels[source]?.length);
  const labels = sources.map((source) => ({ source, labels: variety.labels[source]!.map((label) => `“${label}”`).join(" / ") }));
  if (labels.length) paragraphs.push({
    kn: `ಈ ದರ್ಜೆಯನ್ನು ${knList(labels.map((item) => `${COOPERATIVE_NAMES[item.source].kn} ${item.labels}`))} ಹೆಸರಿನಲ್ಲಿ ${labels.length > 1 ? "ಪ್ರಕಟಿಸುತ್ತವೆ" : "ಪ್ರಕಟಿಸುತ್ತದೆ"}.`,
    en: `Published as ${enList(labels.map((item) => `${item.labels} by ${COOPERATIVE_NAMES[item.source].en}`))}.`,
  });
  const branches = [...new Map(rows.map((row) => [`${row.source}|${row.branch.toUpperCase()}`, row])).values()];
  if (branches.length) {
    const by = (language: "kn" | "en") => sources.filter((source) => branches.some((row) => row.source === source))
      .map((source) => `${COOPERATIVE_NAMES[source][language]} (${branches.filter((row) => row.source === source).map((row) => branchNames(row.branch)[language]).join(", ")})`);
    paragraphs.push({ kn: `ಕಳೆದ 30 ದಿನಗಳಲ್ಲಿ ದರ ಪ್ರಕಟಿಸಿದ ಶಾಖೆಗಳು: ${knList(by("kn"))}.`, en: `Branches that published a rate in the last 30 days: ${enList(by("en"))}.` });
  } else paragraphs.push({ kn: "ಕಳೆದ 30 ದಿನಗಳಲ್ಲಿ ಈ ದರ್ಜೆಯ ದರ ವರದಿಯಾಗಿಲ್ಲ.", en: "No rate for this grade was reported in the last 30 days." });
  const asked = variety.key === FRESH_VARIETY.key ? MARKET_PLACES.filter(isFreshSearchTown).sort((a, b) => FRESH_SEARCH_TOWNS.indexOf(a.slug) - FRESH_SEARCH_TOWNS.indexOf(b.slug)) : [];
  if (asked.length) paragraphs.push({
    kn: `${knList(asked.map((place) => place.kn))} ಹಸಿ ಅಡಿಕೆಗೆ ಈ ಮೂಲಗಳು ಪ್ರತ್ಯೇಕ ದರ ಪ್ರಕಟಿಸುವುದಿಲ್ಲ; ಆ ಊರುಗಳ ಒಣ ಅಡಿಕೆ ದರ ಅವುಗಳ ಪುಟದಲ್ಲಿದೆ.`,
    en: `These sources publish no separate fresh-nut rate for ${enList(asked.map((place) => place.en))}; the dried grades there are on each town's page.`,
  });
  const towns = [...new Map(branches.map((row) => townOf(row.source, row.branch)).filter((place): place is MarketPlace => !!place).map((place) => [place.slug, place])).values()];
  const links = [
    ...towns.map((place) => ({ path: marketPath(place.slug), label: { kn: `${place.kn} ಅಡಿಕೆ ಧಾರಣೆ`, en: `${place.en} arecanut rate` } })),
    ...asked.map((place) => ({ path: marketPath(place.slug), label: { kn: `${place.kn} ಹಸಿ ಅಡಿಕೆ ರೇಟ್`, en: `${place.en} hasi adike rate` } })),
    ...(variety.group === "rashi" || variety.group === "chali" ? [{ path: GUIDE_PATH, label: { kn: "ರಾಶಿ ಮತ್ತು ಚಾಲಿ ವ್ಯತ್ಯಾಸ", en: "Rashi vs Chali" } }] : []),
    { path: VARIETY_HUB_PATH, label: { kn: "ಎಲ್ಲ ಅಡಿಕೆ ದರ್ಜೆಗಳು", en: "All arecanut grades" } },
  ];
  return { title: { kn: `${variety.kn} ಬಗ್ಗೆ`, en: `About ${variety.en}` }, paragraphs, links, sources: note?.sources };
}

/** An "about" entry as plain HTML: heading, both languages' paragraphs, its links and sources. */
function aboutHtml(entry: AboutEntry) {
  return `<h2>${escapeHtml(entry.title.kn)} · ${escapeHtml(entry.title.en)}</h2>`
    + entry.paragraphs.map((paragraph) => `<p lang="kn">${escapeHtml(paragraph.kn)}</p><p lang="en">${escapeHtml(paragraph.en)}</p>`).join("")
    + (entry.links?.length ? `<ul>${entry.links.map((link) => `<li><a href="${link.path}">${escapeHtml(link.label.kn)} · ${escapeHtml(link.label.en)}</a></li>`).join("")}</ul>` : "")
    + (entry.sources?.length ? `<p>ಮೂಲ · Source: ${entry.sources.map(sourceHtml).join(", ")}</p>` : "");
}

/** A variety page as plain HTML: heading, latest rates (when there are any), then what the grade is and who reports it. */
function varietyHtml(variety: GrowerVariety, rows: Rate[], about: AboutEntry) {
  const name = varietyNames(variety);
  const also = VARIETY_SEARCH_NAMES[variety.key];
  const knHead = also?.kn && !name.kn.includes(also.kn) ? `${name.kn} (${also.kn})` : name.kn;
  const enHead = also?.en ? `${name.en} (${also.en})` : name.en;
  const newest = rows.length ? newestOf(rows.map((row) => row.reporting_date)) : "";
  return `<main class="static-page"><h1>${escapeHtml(knHead)} ಧಾರಣೆ · ${escapeHtml(enHead)} price</h1>`
    + (rows.length
      ? `<h2>ಇತ್ತೀಚಿನ ಧಾರಣೆ · Latest rates</h2><p>ಇತ್ತೀಚಿನ ವರದಿ · Latest reported: <time datetime="${newest}">${bilingualDay(newest)}</time>. ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ ರೂಪಾಯಿಗಳಲ್ಲಿ · in rupees per quintal.</p>`
        + rateTable(rows) + `<p>ದರಗಳು ಮೂಲ ಪ್ರಕಟಿಸಿದಂತೆಯೇ. Rates as each cooperative publishes them.</p>`
      : "")
    + aboutHtml(about) + `</main>`;
}

/** A variety's questions: its latest rate per cooperative, and how often rates are updated. */
function varietyFaq(variety: GrowerVariety, rows: Rate[]): FaqItem[] {
  const items: FaqItem[] = [];
  for (const source of ["mamcos", "tss", "tms"] as const) {
    const item = sourceRateItem(variety, source, rows);
    if (item) items.push(item);
  }
  // What the grade is sits in its "about" section just above, so it is not repeated as a question.
  return items.length ? [...items, UPDATE_QUESTION] : [];
}

/** The variety hub as plain HTML: every grade by group, linked, with the guide first. */
function hubHtml() {
  const text = VARIETY_HUB_TEXT;
  const groups = VARIETY_GROUPS.map((group) => `<h2>${escapeHtml(group.kn)} · ${escapeHtml(group.en)}</h2><ul>${VARIETIES.filter((variety) => variety.group === group.key)
    .map((variety) => `<li><a href="${varietySeo(variety).path}">${escapeHtml(variety.kn)} · ${escapeHtml(variety.en)}</a>${GRADE_NOTES[variety.key] ? ` — ${escapeHtml(GRADE_NOTES[variety.key].text.en.split(". ")[0])}.` : ""}</li>`).join("")}</ul>`).join("");
  return `<main class="static-page"><h1>${escapeHtml(text.kn.title)} · ${escapeHtml(text.en.title)}</h1><p lang="kn">${escapeHtml(text.kn.intro)}</p><p lang="en">${escapeHtml(text.en.intro)}</p>`
    + `<p><a href="${GUIDE_PATH}">${escapeHtml(text.kn.guide)} · ${escapeHtml(text.en.guide)}</a></p>${groups}<p>${escapeHtml(text.kn.sources)} ${escapeHtml(text.en.sources)}</p></main>`;
}

/** The two grades' photos at addresses that stay the same, for image search; the app bundles its own copies. */
const RASHI_CHALI_PHOTOS = [guidePhotoPath("arecanut-rashi"), guidePhotoPath("arecanut-chali")];

/** The Rashi and Chali guide as plain HTML, the same text the page shows. */
function guideHtml() {
  const guide = RASHI_CHALI_GUIDE;
  const both = (text: { kn: string; en: string }) => `<p lang="kn">${escapeHtml(text.kn)}</p><p lang="en">${escapeHtml(text.en)}</p>`;
  const rows = guide.table.rows.map((row) => `<tr><th scope="row">${escapeHtml(row.label.kn)} · ${escapeHtml(row.label.en)}</th><td>${escapeHtml(row.rashi.kn)} · ${escapeHtml(row.rashi.en)}</td><td>${escapeHtml(row.chali.kn)} · ${escapeHtml(row.chali.en)}</td></tr>`).join("");
  return `<main class="static-page"><h1>${escapeHtml(guide.title.kn)} · ${escapeHtml(guide.title.en)}</h1>${both(guide.intro)}`
    + guide.sections.map((section, index) => `<h2>${escapeHtml(section.heading.kn)} · ${escapeHtml(section.heading.en)}</h2><img src="${RASHI_CHALI_PHOTOS[index]}" width="480" height="320" loading="lazy" alt="${escapeHtml(`${guide.kinds[index].name.kn} · ${guide.kinds[index].name.en}`)}">${both(section.text)}`).join("")
    + `<h2>${escapeHtml(guide.table.heading.kn)} · ${escapeHtml(guide.table.heading.en)}</h2><table><thead><tr><th></th><th>${escapeHtml(guide.table.columns.rashi.kn)} · ${escapeHtml(guide.table.columns.rashi.en)}</th><th>${escapeHtml(guide.table.columns.chali.kn)} · ${escapeHtml(guide.table.columns.chali.en)}</th></tr></thead><tbody>${rows}</tbody></table>`
    + `<h2>${escapeHtml(guide.prices.heading.kn)} · ${escapeHtml(guide.prices.heading.en)}</h2>${both(guide.prices.text)}`
    + `<p><a href="/variety/rashi">ರಾಶಿ ಅಡಿಕೆ ಧಾರಣೆ · Rashi arecanut price</a> · <a href="/variety/chali">ಚಾಲಿ ಅಡಿಕೆ ಧಾರಣೆ · Chali arecanut price</a></p>`
    + `<p>ಮೂಲಗಳು · Sources: ${guide.sources.map(sourceHtml).join(", ")}</p></main>`;
}

/**
 * The page Cloudflare Pages serves, with a real 404 status, for any address that has no file: the app shell (which
 * shows "Page not found" for an unknown route), marked noindex and without a canonical address. Client-only private
 * pages (workspace, data quality) are rewritten to it with a 200 in public/_redirects.
 */
function notFoundHtml(home: string, siteUrl: string) {
  const page: SeoPage = { path: "/404", label: { kn: "ಪುಟ ಸಿಗಲಿಲ್ಲ", en: "Page not found" },
    kn: { title: "ಪುಟ ಸಿಗಲಿಲ್ಲ · Page not found | ಅಡಿಕೆ ನಾಡಿ", description: "ಈ ವಿಳಾಸದಲ್ಲಿ ಪುಟ ಇಲ್ಲ. ಇಂದಿನ ಅಡಿಕೆ ಧಾರಣೆಗೆ ಮುಖಪುಟ ನೋಡಿ." },
    en: { title: "Page not found | Areca Pulse", description: "There is no page at this address. See the home page for today's arecanut rates." } };
  const content = `<main class="static-page"><h1>ಪುಟ ಸಿಗಲಿಲ್ಲ · Page not found</h1><p lang="kn">${escapeHtml(page.kn.description)}</p><p lang="en">${escapeHtml(page.en.description)}</p></main>`;
  return pageHtml(home, siteUrl, page, [], content)
    .replace(/\s*<link rel="canonical"[^>]*>/, "")
    .replace(/\s*<meta property="og:url"[^>]*>/, "")
    .replace("</head>", `  <meta name="robots" content="noindex" />\n  </head>`);
}

/** Public contact address. Also in src/services/brand.tsx (footer) and index.html (structured data). */
const CONTACT_EMAIL = "contact@adikenaadi.com";

/** RFC 9116 security.txt. It must carry an expiry, so it is set one year from each build. */
function securityTxt(siteUrl: string) {
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
  return `Contact: mailto:${CONTACT_EMAIL}\nExpires: ${expires}\nPreferred-Languages: en, kn\nCanonical: ${siteUrl}/.well-known/security.txt\n`;
}

const PEPPER_KEYWORDS = ["black pepper price", "black pepper rate today", "kalu menasu rate", "ಕಾಳುಮೆಣಸು ಬೆಲೆ", "ಕಾಳುಮೆಣಸು ಧಾರಣೆ", "Karnataka APMC", "AGMARKNET"];

/** Data files the pages load, at the addresses they ask for. */
function writeDataFiles(outDir: string, files: Map<string, unknown>) {
  for (const [path, body] of files) {
    mkdirSync(dirname(resolve(outDir, path.slice(1))), { recursive: true });
    writeFileSync(resolve(outDir, path.slice(1)), JSON.stringify(body));
  }
}

const CARDAMOM_KEYWORDS = ["cardamom price", "cardamom price today", "elakki price", "yelakki rate", "ಏಲಕ್ಕಿ ಬೆಲೆ", "ಏಲಕ್ಕಿ ಧಾರಣೆ", "Spices Board auction", "small cardamom"];

/** The cardamom pages, their data files, questions and sitemap dates. */
function writeCardamom(cardamom: CardamomBuild | null, { outDir, siteUrl, lastmod, faq, write: writePage }: {
  outDir: string; siteUrl: string; lastmod: Map<string, string>; faq: FaqFile; write: (page: SeoPage, content?: string, structured?: object[], image?: PageImage) => void;
}) {
  const write: typeof writePage = (page, content, structured, image = cropImage(CARDAMOM_GUIDE_DATA)) => writePage(page, content, structured, image);
  const seo = (path: string) => SEO_PAGES.find((page) => page.path === path)!, hubPage = seo(CARDAMOM_PATH), guidePage = seo(CARDAMOM_GUIDE_PATH);
  const crumb: [string, string] = [hubPage.label.kn, CARDAMOM_PATH];
  const others: [string, (build: CardamomBuild) => string][] = [["compare", cardamomCompareHtml], ["prices", cardamomPricesHtml], ["sell-or-wait", cardamomSellHtml]];
  const head = guideHead(siteUrl, guidePage, CARDAMOM_GUIDE_DATA);
  write(guidePage, cardamomGuideHtml(), [breadcrumbs(siteUrl, [crumb, [guidePage.label.kn, CARDAMOM_GUIDE_PATH]]), head.article], head.image);
  if (!cardamom?.auctions.length) {
    for (const page of [hubPage, ...others.map(([path]) => seo(`${CARDAMOM_PATH}/${path}`))]) write(page);
    return;
  }
  writeDataFiles(outDir, cardamomFiles(cardamom));
  const newest = newestOf(cardamom.auctions.map((item) => item.date));
  lastmod.set(CARDAMOM_PATH, newest);
  faq[CARDAMOM_PATH] = cardamomQuestions(cardamom);
  Object.assign(faq, cropPagesFaq({ key: "cardamom", months: cardamom.hub.months, today: cardamom.today, format: (price) => `₹${Math.round(price).toLocaleString("en-IN")}` }));
  const dated = { ...hubPage, kn: { ...hubPage.kn, description: `${cardamomLead(cardamom)}${hubPage.kn.description}` } };
  write(dated, cardamomHubHtml(cardamom), [breadcrumbs(siteUrl, [crumb]), datasetJsonLd(siteUrl, dated, { dateModified: newest, temporalCoverage: `${cardamom.hub.months[0][0]}/..`,
    variableMeasured: "Small cardamom auction price (INR per kg)", keywords: CARDAMOM_KEYWORDS })]);
  for (const [path, html] of others) {
    const page = seo(`${CARDAMOM_PATH}/${path}`);
    lastmod.set(page.path, newest);
    write(page, html(cardamom), [breadcrumbs(siteUrl, [crumb, [page.label.kn, page.path]]), ...(path === "prices" ? [datasetJsonLd(siteUrl, page, { dateModified: newest, temporalCoverage: `${cardamom.hub.months[0][0]}/..`,
      variableMeasured: "Small cardamom auction price (INR per kg)", keywords: [...CARDAMOM_KEYWORDS, "cardamom price history", "cardamom price chart"] })] : [])]);
  }
}

/** The black pepper pages (hub, guide, one per town), their data files, questions and sitemap dates. */
function writePepper(pepper: PepperBuild | null, { outDir, siteUrl, lastmod, faq, write: writePage }: {
  outDir: string; siteUrl: string; lastmod: Map<string, string>; faq: FaqFile; write: (page: SeoPage, content?: string, structured?: object[], image?: PageImage) => void;
}) {
  const write: typeof writePage = (page, content, structured, image = cropImage(PEPPER_GUIDE_DATA)) => writePage(page, content, structured, image);
  const hubPage = SEO_PAGES.find((page) => page.path === PEPPER_PATH)!, guidePage = SEO_PAGES.find((page) => page.path === PEPPER_GUIDE_PATH)!;
  const crumb: [string, string] = [hubPage.label.kn, PEPPER_PATH];
  const lead = (page: SeoPage, text: string): SeoPage => ({ ...page, kn: { ...page.kn, description: `${text}${page.kn.description}` } });
  const dataset = (page: SeoPage, from?: string) => datasetJsonLd(siteUrl, page, { dateModified: lastmod.get(page.path), temporalCoverage: from && `${from}/..`,
    variableMeasured: "Black pepper market price (INR per quintal)", keywords: PEPPER_KEYWORDS });
  const head = guideHead(siteUrl, guidePage, PEPPER_GUIDE_DATA);
  write(guidePage, pepperGuideHtml(), [breadcrumbs(siteUrl, [crumb, [guidePage.label.kn, PEPPER_GUIDE_PATH]]), head.article], head.image);
  const others = SEO_PAGES.filter((page) => page.path.startsWith(`${PEPPER_PATH}/`));
  if (!pepper) {
    for (const page of [hubPage, ...others, ...PEPPER_TOWN_PAGES]) write(page);
    return;
  }
  writeDataFiles(outDir, pepperFiles(pepper));
  const quotes = latestQuotes(pepper.rows, pepper.today), reference = referenceOn(pepper.rows, pepper.today);
  if (quotes.length) lastmod.set(PEPPER_PATH, newestOf(quotes.map((quote) => quote.date)));
  faq[PEPPER_PATH] = pepperQuestions(pepper);
  Object.assign(faq, cropPagesFaq({ key: "pepper", months: pepper.hub.months, today: pepper.today, format: (price) => `₹${Math.round(price / 100).toLocaleString("en-IN")}` }));
  const dated = reference ? lead(hubPage, pepperLead(reference.newest, reference.price, pepper.today)) : hubPage;
  write(dated, pepperHubHtml(pepper), [breadcrumbs(siteUrl, [crumb]), dataset(dated, pepper.hub.months[0]?.[0])]);
  const pages = pepperPagesHtml(pepper);
  for (const page of others) {
    if (quotes.length) lastmod.set(page.path, lastmod.get(PEPPER_PATH)!);
    write(page, pages.get(page.path), [breadcrumbs(siteUrl, [crumb, [page.label.kn, page.path]]), ...(page.path === `${PEPPER_PATH}/prices` ? [dataset(page, pepper.hub.months[0]?.[0])] : [])]);
  }
  PEPPER_PLACES.forEach((place, index) => {
    const page = PEPPER_TOWN_PAGES[index], town = pepper.towns.get(place.slug);
    const own = quotes.filter((quote) => quote.market === place.market);
    if (own.length) lastmod.set(page.path, newestOf(own.map((quote) => quote.date)));
    faq[page.path] = pepperTownQuestions(pepper, place);
    // A report far below the reference is not put in front of a searcher as the town's price.
    const quoted = own.filter((quote) => quote.standing === "in_line").sort((a, b) => b.date.localeCompare(a.date))[0];
    const townPage = quoted ? lead(page, pepperLead(quoted.date, quoted.modal, pepper.today)) : page;
    write(townPage, pepperTownHtml(pepper, place), [breadcrumbs(siteUrl, [crumb, [place.kn, page.path]]), ...(town ? [dataset(townPage, town.months[0][0])] : [])]);
  });
}

/** Writes robots.txt, sitemap.xml and security.txt, and puts the site address into index.html's link-preview tags. */
function seo(siteUrl: string, apiUrl: string | undefined): Plugin {
  let outDir = "";
  let root = "";
  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${SITEMAP_PATHS.map((path) => `  <url><loc>${siteUrl}${path}</loc></url>`).join("\n")}\n</urlset>\n`;
  const files: Record<string, { body: string; type: string }> = {
    "/robots.txt": { body: robots, type: "text/plain" },
    "/sitemap.xml": { body: sitemap, type: "application/xml" },
    "/.well-known/security.txt": { body: securityTxt(siteUrl), type: "text/plain" },
  };
  return {
    name: "areca-pulse-seo",
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); root = config.root; },
    transformIndexHtml: (html) => pageHtml(html.replaceAll("%SITE_URL%", siteUrl), siteUrl, SEO_PAGES[0], [], "",
      [webPageJsonLd(siteUrl, SEO_PAGES[0]), datasetJsonLd(siteUrl, SEO_PAGES[0])]),
    // One file per public page (prices.html is served at /prices), so each address has its own title and description.
    async closeBundle() {
      if (!outDir) return;
      let home: string;
      try { home = readFileSync(resolve(outDir, "index.html"), "utf8"); } catch { return; }
      // Prices are written only for a real deployment (an HTTPS API); local builds and tests fetch nothing.
      let rates = new Map<string, Rate[]>();
      if (apiUrl?.startsWith("https://")) {
        try { rates = await latestRates(apiUrl.replace(/\/+$/, "")); }
        catch (error) { console.warn(`Latest rates were not written into the variety pages: ${error instanceof Error ? error.message : error}`); }
      }
      // Every grade gets its own page, so no link the app makes ends in a 404; only those with recent rates go in the
      // sitemap and the page links (a page with no rates is thin). A page names only the cooperatives it shows.
      const shownBy = (variety: GrowerVariety) => {
        const rows = rates.get(variety.key) ?? [];
        return rows.length ? [...new Set(rows.map((row) => row.source))] : undefined;
      };
      // Search listings use the dated pages; the links between pages keep their plain labels either way.
      const allVarietyPages = VARIETIES.map((variety) => withSnippet(varietySeo(variety, shownBy(variety)),
        snippetFrom((rates.get(variety.key) ?? []).map((row) => ({ name: "", date: row.reporting_date, price: row.average_price })), 1)));
      const varietyPages = allVarietyPages.filter((_, index) => rates.has(VARIETIES[index].key));
      const homeSnippet = snippetFrom(VARIETIES.filter((variety) => variety.everyday && rates.has(variety.key))
        .flatMap((variety) => rates.get(variety.key)!.map((row) => ({ name: variety.kn, date: row.reporting_date, price: row.average_price }))));
      // Each page's newest report date (the sitemap's <lastmod>), its "today's rates" questions and its "about" text.
      const lastmod = new Map<string, string>();
      const faq: FaqFile = { ...GUIDE_FAQ };
      for (const path of [GUIDE_PATH, PEPPER_GUIDE_PATH, CARDAMOM_GUIDE_PATH]) lastmod.set(path, GUIDES_REVIEWED);
      const photos: Record<string, string[]> = { [GUIDE_PATH]: RASHI_CHALI_PHOTOS, ...Object.fromEntries([PEPPER_GUIDE_DATA, CARDAMOM_GUIDE_DATA].map((guide) => [guide.path, guidePhotos(guide).map((photo) => guidePhotoPath(photo.file))])) };
      const about: AboutFile = {};
      const DATASET_ROUTES: Record<string, { temporalCoverage?: string; variableMeasured?: string }> = {
        "/": {},
        "/prices": {},
        "/overview": {},
        "/analytics": {},
        "/compare": {},
        "/monthly-trends": { temporalCoverage: "2014/.." },
        "/supply": { variableMeasured: "Arecanut market arrivals (quintals/tonnes), production, and growing-region weather" },
      };
      const write = (page: SeoPage, content = "", structured: object[] = [], image?: PageImage) => {
        const file = resolve(outDir, page.path === "/" ? "index.html" : `${page.path.slice(1)}.html`);
        const modified = lastmod.get(page.path);
        const questions = faq[page.path];
        if (questions?.length) {
          content = content.replace(/<\/main>\s*$/, `${faqHtml(questions)}</main>`);
          structured = [...structured, faqJsonLd(questions)];
        }
        structured = [webPageJsonLd(siteUrl, page, modified), ...structured];
        mkdirSync(dirname(file), { recursive: true });
        const html = pageHtml(home, siteUrl, page, [...varietyPages, ...MARKET_PAGES], content, structured, image);
        writeFileSync(file, page.noindex ? html.replace("</head>", `  <meta name="robots" content="noindex" />\n  </head>`) : html);
      };
      const allDates = [...rates.values()].flat().map((row) => row.reporting_date);
      const homeDates = VARIETIES.filter((variety) => variety.everyday).flatMap((variety) => (rates.get(variety.key) ?? []).map((row) => row.reporting_date));
      if (homeDates.length) lastmod.set("/", newestOf(homeDates));
      if (allDates.length) lastmod.set("/prices", newestOf(allDates));
      faq["/"] = homeFaq(rates);
      for (const page of SEO_PAGES) {
        const dsMeta = DATASET_ROUTES[page.path];
        const ds = dsMeta ? [datasetJsonLd(siteUrl, page, { ...dsMeta, dateModified: lastmod.get(page.path) })] : [];
        if (page.path === "/") {
          const homePage = withSnippet(page, homeSnippet);
          write(homePage, homeHtml(page, rates), [datasetJsonLd(siteUrl, homePage, { dateModified: lastmod.get("/") })]);
        }
        // The rates page's description leads with the same everyday-variety rates as the home page when fresh;
        // the title stays evergreen so slower crawls never display a stale date.
        else if (page.path === "/prices") {
          const pricesPage = withSnippet(page, homeSnippet);
          write(pricesPage, `<main class="static-page"><h1>${escapeHtml(page.label.kn)} · ${escapeHtml(page.label.en)}</h1>`
            + `<p lang="kn">${escapeHtml(page.kn.description)}</p><p lang="en">${escapeHtml(page.en.description)}</p></main>`,
            [datasetJsonLd(siteUrl, pricesPage, { dateModified: lastmod.get("/prices") })]);
        }
        else if (page.path === VARIETY_HUB_PATH) write(page, hubHtml(), [breadcrumbs(siteUrl, [["ಅಡಿಕೆ ದರ್ಜೆಗಳು", VARIETY_HUB_PATH]])]);
        else if (cropOfPath(page.path).key !== "arecanut") continue; // written below, each crop's pages together
        else if (page.path === GUIDE_PATH) write(page, guideHtml(), [breadcrumbs(siteUrl, [["ಅಡಿಕೆ ದರ್ಜೆಗಳು", VARIETY_HUB_PATH], ["ರಾಶಿ ಮತ್ತು ಚಾಲಿ", GUIDE_PATH]]),
          articleJsonLd(siteUrl, page, `${RASHI_CHALI_GUIDE.title.kn} · ${RASHI_CHALI_GUIDE.title.en}`, RASHI_CHALI_PHOTOS)]);
        else write(page, "", ds);
      }
      // Arrivals for the towns' "about" text: one request for every market; without it the sentence is left out.
      let recent: Recent | null = null;
      if (apiUrl?.startsWith("https://")) {
        try { recent = await recentArrivals(apiUrl.replace(/\/+$/, "")); }
        catch (error) { console.warn(`Arrivals were not written into the town pages: ${error instanceof Error ? error.message : error}`); }
      }
      const townDates: string[] = [];
      const townPrices: { slug: string; prices: DailyPrices }[] = [];
      // Twelve years of each town APMC's prices from the committed archive; the months after it come from the API.
      const archive = readArchive(resolve(root, "../data-platform/forecasting/daily_archive"), new Set(MARKET_PLACES.flatMap((place) => place.apmc ? [place.apmc] : [])));
      if (!archive) console.warn("The AGMARKNET daily archive was not found; town pages carry the API's last year only.");
      const lastYearFrom = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - (STATIC_HISTORY_MONTHS - 1), 1)).toISOString().slice(0, 10);
      const historyFrom = archive ? `${archive.last}-01` : lastYearFrom;
      mkdirSync(resolve(outDir, TOWN_HISTORY_DIR.slice(1)), { recursive: true });
      for (const [index, place] of MARKET_PLACES.entries()) {
        let content = "";
        let rows: PlaceRate[] = [], fresh: Rate[] = [];
        const path = MARKET_PAGES[index + 1].path;
        const archived = place.apmc ? archive?.prices.get(place.apmc) : undefined;
        let history: TownHistory | null = place.apmc && archived ? buildTownHistory(place.apmc, archived) : null, dailyPrices = archived;
        if (apiUrl?.startsWith("https://")) {
          const api = apiUrl.replace(/\/+$/, "");
          // The recent months are extra: if they cannot be read, the page keeps the archive's history and its latest rates.
          if (place.apmc) {
            try { dailyPrices = joinPrices(archived, await recentApmcPrices(api, place, historyFrom), historyFrom); history = buildTownHistory(place.apmc, dailyPrices); }
            catch (error) { console.warn(`Recent history was not written into ${place.en}'s page: ${error instanceof Error ? error.message : error}`); }
          }
          try {
            rows = await placeRates(api, place);
            if (isFreshSearchTown(place) && !rows.some(isFreshRate)) fresh = rates.get(FRESH_VARIETY.key) ?? [];
            if (rows.length || history) {
              about[path] = townAbout(place, rows, recent);
              content = placeHtml(place, rows, history, about[path], fresh);
            }
          }
          catch (error) { console.warn(`Rates were not written into ${place.en}'s page: ${error instanceof Error ? error.message : error}`); }
        }
        if (dailyPrices) townPrices.push({ slug: place.slug, prices: dailyPrices });
        if (history) writeFileSync(resolve(outDir, townHistoryFile(place.slug).slice(1)), JSON.stringify(history));
        if (rows.length) { lastmod.set(path, newestOf(rows.map((row) => row.date))); townDates.push(lastmod.get(path)!); }
        faq[path] = townFaq(place, rows, fresh);
        // A town's cooperative rates lead its snippet when fresh; its APMC's named varieties stand in when they are not.
        const quoted = rows.filter((row) => row.short).map((row) => ({ name: row.short, date: row.date, price: row.price, apmc: row.source.startsWith("ಎಪಿಎಂಸಿ") }));
        // The description names only grades this page shows (not the generic "ರಾಶಿ, ಚಾಲಿ, ಬೆಟ್ಟೆ").
        const townPage = withSnippet(marketSeo(place, townGrades(rows)), snippetFrom(quoted.filter((row) => !row.apmc)) ?? snippetFrom(quoted));
        const townStructured: object[] = [breadcrumbs(siteUrl, [["ಮಾರುಕಟ್ಟೆ", MARKETS_SEO.path], [place.kn, path]])];
        if (rows.length || history) {
          townStructured.push(datasetJsonLd(siteUrl, townPage, {
            dateModified: lastmod.get(path),
            temporalCoverage: history ? `${history.from}/${history.to}` : undefined,
          }));
        }
        write(townPage, content, townStructured);
      }
      writeFileSync(resolve(outDir, THEN_NOW_FILE.slice(1)), JSON.stringify(arecanutYearly(townPrices)));
      const pepper = await loadPepper(resolve(root, PEPPER_ARCHIVE), apiUrl?.startsWith("https://") ? apiUrl.replace(/\/+$/, "") : undefined);
      if (!pepper) console.warn("The black pepper archive was not found; its pages were written without prices.");
      writePepper(pepper, { outDir, siteUrl, lastmod, faq, write });
      const cardamom = await loadCardamom(resolve(root, CARDAMOM_ARCHIVE), apiUrl?.startsWith("https://") ? apiUrl.replace(/\/+$/, "") : undefined);
      if (!cardamom) console.warn("The cardamom archive was not found; its pages were written without prices.");
      writeCardamom(cardamom, { outDir, siteUrl, lastmod, faq, write });
      if (townDates.length) lastmod.set(MARKETS_SEO.path, newestOf(townDates));
      write(MARKETS_SEO, marketsHtml(), [breadcrumbs(siteUrl, [["ಮಾರುಕಟ್ಟೆ", MARKETS_SEO.path]])]);
      VARIETIES.forEach((variety, index) => {
        const page = allVarietyPages[index], rows = rates.get(variety.key) ?? [];
        if (rows.length) lastmod.set(page.path, newestOf(rows.map((row) => row.reporting_date)));
        // The grade's "about" text is written on every build; its rates and questions only when they were read.
        about[page.path] = varietyAbout(variety, rows);
        faq[page.path] = varietyFaq(variety, rows);
        const varietyStructured: object[] = [breadcrumbs(siteUrl, [["ಅಡಿಕೆ ದರ್ಜೆಗಳು", VARIETY_HUB_PATH], [`${variety.kn} ಧಾರಣೆ`, page.path]])];
        if (rows.length) varietyStructured.push(datasetJsonLd(siteUrl, page, { dateModified: lastmod.get(page.path) }));
        write(page, varietyHtml(variety, rows, about[page.path]), varietyStructured);
      });
      writeFileSync(resolve(outDir, FAQ_FILE.slice(1)), JSON.stringify(Object.fromEntries(Object.entries(faq).filter(([, items]) => items.length))));
      writeFileSync(resolve(outDir, ABOUT_FILE.slice(1)), JSON.stringify(about));
      writeFileSync(resolve(outDir, "404.html"), notFoundHtml(home, siteUrl));
      // Shimoga is Shivamogga, Tumkur is Tumakuru, and hasi-adike / kempu-adike open their canonical variety page.
      appendFileSync(resolve(outDir, "_redirects"), `\n# Other spellings of a town's or variety's name (written by the build).\n${[...marketRedirects(), ...varietyRedirects(), ...pepperRedirects(), ...cardamomRedirects()].join("\n")}\n`);
      // <lastmod> is the newest report date each page shows, not the build date: a rebuild with no new rates changes nothing.
      if (lastmod.size) {
        const entry = (path: string) => `  <url><loc>${siteUrl}${path}</loc>${lastmod.has(path) ? `<lastmod>${lastmod.get(path)}</lastmod>` : ""}${(photos[path] ?? []).map((photo) => `<image:image><image:loc>${siteUrl}${photo}</image:loc></image:image>`).join("")}</url>`;
        const entries = [...SITEMAP_PATHS, ...varietyPages.map((page) => page.path)].map(entry);
        writeFileSync(resolve(outDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${entries.join("\n")}\n</urlset>\n`);
      }
    },
    configureServer(server) {
      // This year beside last year, from the archive alone, so the home page's comparison shows in development too.
      let yearly: string | null = null;
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] !== THEN_NOW_FILE) return next();
        const archive = yearly ? null : readArchive(resolve(root, "../data-platform/forecasting/daily_archive"), new Set(MARKET_PLACES.flatMap((place) => place.apmc ? [place.apmc] : [])));
        yearly ??= JSON.stringify(arecanutYearly(MARKET_PLACES.flatMap((place) => { const prices = place.apmc && archive?.prices.get(place.apmc); return prices ? [{ slug: place.slug, prices }] : []; })));
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.end(yearly);
      });
      // The pepper and cardamom pages' data files, built from the archives, so the pages work in development too.
      for (const [folder, load] of [
        [dirname(PEPPER_FILE), async () => { const build = await loadPepper(resolve(root, PEPPER_ARCHIVE)); return build && pepperFiles(build); }],
        [dirname(CARDAMOM_FILE), async () => { const build = await loadCardamom(resolve(root, CARDAMOM_ARCHIVE)); return build && cardamomFiles(build); }],
      ] as const) {
        let built: Promise<Map<string, unknown> | null> | null = null;
        server.middlewares.use((request, response, next) => {
          const path = request.url?.split("?")[0] ?? "";
          if (!path.startsWith(`${folder}/`)) return next();
          built ??= load();
          built.then((all) => {
            const body = all?.get(path);
            if (!body) return next();
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.end(JSON.stringify(body));
          }).catch(next);
        });
      }
      server.middlewares.use((request, response, next) => {
        const file = files[request.url?.split("?")[0] ?? ""];
        if (!file) return next();
        response.setHeader("Content-Type", `${file.type}; charset=utf-8`);
        response.end(file.body);
      });
    },
    generateBundle() {
      for (const [path, file] of Object.entries(files)) this.emitFile({ type: "asset", fileName: path.slice(1), source: file.body });
    },
  };
}

/**
 * Cloudflare Web Analytics: privacy-first page views, no cookies and no personal data. The beacon is added only when a
 * site token is configured, so local builds and tests send nothing. _headers allows its script and its report address.
 */
function analytics(token: string | undefined): Plugin {
  if (token && !/^[a-f0-9]{32}$/.test(token)) throw new Error("VITE_CF_ANALYTICS_TOKEN must be the 32-character site token from Cloudflare Web Analytics.");
  return {
    name: "areca-pulse-analytics",
    apply: "build",
    transformIndexHtml: (html) => token
      ? html.replace("</body>", `  <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${token}"}'></script>\n  </body>`)
      : html,
  };
}

/**
 * Google Analytics through the site's Google tag (public/google-tag.js), at the top of <head> (after the charset, as Google asks). Added
 * only when a tag ID is configured, so local builds and tests send nothing. _headers allows Google's script and its
 * report addresses; privacy.html says the site uses Google Analytics cookies.
 */
function googleTag(id: string | undefined): Plugin {
  if (id && !/^(GTM|G|GT)-[A-Z0-9]+$/.test(id)) throw new Error("VITE_GOOGLE_TAG_ID must be a Google tag ID such as GTM-XXXXXXX or G-XXXXXXXXXX.");
  return {
    name: "areca-pulse-google-tag",
    apply: "build",
    transformIndexHtml: (html) => id ? html.replace(/(<meta charset="UTF-8" \/>\n)/, `$1    <script src="/google-tag.js" data-id="${id}"></script>\n`) : html,
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, "../", "VITE_");
  const siteUrl = (env.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, "");
  return {
    plugins: [react(), seo(siteUrl, env.VITE_API_BASE_URL || undefined), analytics(env.VITE_CF_ANALYTICS_TOKEN || undefined), googleTag(env.VITE_GOOGLE_TAG_ID || undefined)],
    envDir: "../",
  };
});
